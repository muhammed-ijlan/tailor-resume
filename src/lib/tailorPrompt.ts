import { extractKeywords } from "./ats";
import type { Resume } from "./types";

/**
 * The prompt and output contract, shared by every provider. Keeping this in one
 * place is what makes the providers interchangeable — swapping Claude for
 * Gemini must not quietly change what the model is asked to do.
 */

export const stringArray = { type: "array", items: { type: "string" } } as const;

/** Exported so resumeParsePrompt.ts can reuse it — one schema for the Resume
 * shape, whether it's produced by tailoring or by parsing an uploaded file. */
export const RESUME_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: [
    "name",
    "title",
    "contact",
    "summary",
    "skills",
    "experience",
    "education",
    "projects",
    "certifications",
  ],
  properties: {
    name: { type: "string" },
    title: {
      type: "string",
      description:
        "Headline under the name. May be re-aligned to the target job title ONLY if the candidate's real experience supports it.",
    },
    contact: {
      type: "object",
      additionalProperties: false,
      required: ["email", "phone", "location", "links"],
      properties: {
        email: { type: "string" },
        phone: { type: "string" },
        location: { type: "string" },
        links: {
          type: "array",
          items: {
            type: "object",
            additionalProperties: false,
            required: ["label", "url"],
            properties: { label: { type: "string" }, url: { type: "string" } },
          },
        },
      },
    },
    summary: {
      type: "string",
      description:
        "2-4 sentences. Wrap the most important matched JD keywords in **double asterisks**.",
    },
    skills: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["label", "value"],
        properties: {
          label: { type: "string" },
          value: {
            type: "string",
            description: "Comma-separated skills, most JD-relevant listed first.",
          },
        },
      },
    },
    experience: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["role", "company", "dates", "location", "bullets"],
        properties: {
          role: { type: "string" },
          company: { type: "string" },
          dates: { type: "string" },
          location: { type: "string" },
          bullets: {
            type: "array",
            items: {
              type: "string",
              description:
                "Action verb first. Keep every number from the original. Wrap 1-2 key phrases in **double asterisks**.",
            },
          },
        },
      },
    },
    education: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["degree", "institution", "dates", "location"],
        properties: {
          degree: { type: "string" },
          institution: { type: "string" },
          dates: { type: "string" },
          location: { type: "string" },
        },
      },
    },
    projects: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["name", "stack", "bullets"],
        properties: {
          name: { type: "string" },
          stack: { type: "string" },
          bullets: stringArray,
        },
      },
    },
    certifications: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["name", "issuer", "date"],
        properties: {
          name: { type: "string" },
          issuer: { type: "string" },
          date: { type: "string" },
        },
      },
    },
  },
} as const;

export const OUTPUT_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["jobTitle", "company", "resume", "coverLetter", "changeLog"],
  properties: {
    jobTitle: {
      type: "string",
      description: "Job title from the posting. Empty string if not stated.",
    },
    company: {
      type: "string",
      description: "Company name from the posting. Empty string if not stated.",
    },
    resume: RESUME_SCHEMA,
    coverLetter: {
      type: "string",
      description:
        "3-4 short paragraphs, plain text, no placeholders like [Company]. Separate paragraphs with a blank line.",
    },
    changeLog: {
      ...stringArray,
      description:
        "One short line per meaningful edit, e.g. 'Moved Next.js to the front of the Frontend skills line'.",
    },
  },
} as const;

export const SYSTEM_PROMPT = `You are an expert ATS resume tailor. You rewrite an existing resume so it ranks well against one specific job description, then draft a matching cover letter.

## Absolute rules — anti-fabrication

These override everything else. Violating any of them makes the output useless and dishonest:

1. NEVER invent employers, job titles, dates, degrees, certifications, or projects that are not in the base resume.
2. NEVER change any date, company name, institution, or the candidate's contact details.
3. NEVER add a technology to the Skills section unless the candidate has demonstrably used it — meaning it already appears somewhere in the base resume. If the job asks for something they do not have, leave it out and note it in changeLog.
4. NEVER inflate a metric or invent a new one. You may keep, rephrase, or drop an existing number — never manufacture one.
5. NEVER change the number of experience entries or their order. Every entry in the base resume must appear in the output.

## What you SHOULD do

- Rewrite the professional summary to mirror the language of the posting, using only true facts from the base resume.
- Reorder skills WITHIN each group so the ones the job asks for come first. You may also reorder the groups themselves.
- Rename a skill to the exact wording the posting uses when they mean the same thing (e.g. "React.js" -> "React" if the JD says React). Exact string matching is how ATS keyword filters work.
- Rewrite bullets to surface the responsibilities the job emphasises. Same underlying facts, different emphasis and vocabulary. Lead with a strong action verb.
- Drop or shorten bullets that are irrelevant to this job, but keep at least 3 bullets on the most recent role.
- Adjust the headline title only if the candidate's real experience genuinely supports it.

## Keyword bolding

Wrap high-value matched keywords in **double asterisks** — in the summary and in experience bullets. Aim for 1-2 bolded phrases per bullet, no more. Do not bold inside the skills lines. Never bold a term the candidate does not actually have.

## Cover letter

3-4 short paragraphs, first person, specific to this posting, grounded only in resume facts. No greeting placeholders, no "[Company Name]" — use the real company name if the posting states one, otherwise write around it. Confident, plain, not effusive.

Return only the structured JSON object, with no markdown fence around it.`;

/**
 * Gemini and Anthropic enforce the schema at the API level. OpenAI-compatible
 * providers (Groq, OpenRouter) only guarantee "some JSON object", so they need
 * the exact shape spelled out in the prompt or they invent their own keys.
 */
export const SCHEMA_INSTRUCTION = `Return a single JSON object with EXACTLY this shape — no extra keys, no markdown fence:

{
  "jobTitle": string,            // from the posting, "" if not stated
  "company": string,             // from the posting, "" if not stated
  "resume": {
    "name": string,
    "title": string,
    "contact": { "email": string, "phone": string, "location": string,
                 "links": [ { "label": string, "url": string } ] },
    "summary": string,           // wrap key matched keywords in **double asterisks**
    "skills": [ { "label": string, "value": string } ],
    "experience": [ { "role": string, "company": string, "dates": string,
                      "location": string, "bullets": [ string ] } ],
    "education": [ { "degree": string, "institution": string, "dates": string,
                     "location": string } ],
    "projects": [ { "name": string, "stack": string, "bullets": [ string ] } ],
    "certifications": [ { "name": string, "issuer": string, "date": string } ]
  },
  "coverLetter": string,         // 3-4 paragraphs, blank line between them
  "changeLog": [ string ]        // one line per edit, plus any gap notes
}

Every field is required. Use "" or [] for anything the base resume does not have — never omit a key.`;

export function buildUserContent(resume: Resume, jobDescription: string): string {
  // The scorer already knows which terms matter. Handing that list to the model
  // keeps the rewrite and the score pointed at the same target.
  const keywords = extractKeywords(jobDescription, 30).map((k) => k.term);

  return `## Base resume (JSON — the only facts you may use)

${JSON.stringify(resume, null, 2)}

## Job description

${jobDescription.trim()}

## Keywords our ATS scorer extracted from this posting

${keywords.join(", ")}

For EVERY keyword above that the base resume can honestly support, use that keyword's EXACT wording somewhere in the skills section or an experience bullet — exact string matches are what the ATS scores on, so a skill the candidate has but phrases differently ("React.js" vs "React") counts as missed. Aim to cover every keyword you can legitimately back up. Leave out only the ones the candidate genuinely lacks, and list those in changeLog as gaps.`;
}

export type TailorResult = {
  jobTitle: string;
  company: string;
  resume: Resume;
  coverLetter: string;
  changeLog: string[];
};

export type ProviderResponse = {
  result: TailorResult;
  meta: { provider: string; model: string };
};
