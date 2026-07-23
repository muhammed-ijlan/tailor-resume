import { RESUME_SCHEMA } from "./tailorPrompt";

/**
 * Prompt + schema for turning an uploaded/pasted resume into the app's
 * structured Resume shape. Deliberately separate from tailorPrompt.ts: this is
 * an extraction task (read what's there, don't change it), while tailoring is
 * a rewriting task (reframe what's there for a specific posting) — mixing the
 * two prompts would risk the parser "improving" wording it should just copy.
 */

export const PARSE_SYSTEM_PROMPT = `You extract structured resume data from raw text. The text was typically copy-pasted from a PDF or Word document, so it may have broken line breaks, stray page numbers or headers, inconsistent spacing, or hyphenation split across lines.

## Rules

1. Extract only what is actually present in the text. Never invent a job, company, date, degree, certification, or skill that isn't there.
2. This is extraction, not editing. Fix obvious artifacts from the source format — a word broken by a line-break hyphen, doubled whitespace, a stray page number sitting alone on its own line — but do not rephrase, rewrite, condense, or improve the candidate's own wording. Copy bullets and the summary close to verbatim.
3. Preserve dates exactly as written in the source (e.g. "Jan 2020 - Present", "2019", "06/2021-08/2023") — do not reformat or normalize them.
4. Group skills the way the source does. If the source already has categories (e.g. "Languages", "Frontend", "Tools"), keep those exact category labels. If it's just a flat list with no categories, put everything under one group labeled "Skills".
5. Extract links (LinkedIn, GitHub, portfolio, personal site) with a short, human label ("LinkedIn", "GitHub", "Portfolio").
6. If a field genuinely is not present in the text, use an empty string or empty array for it. Never guess, never write a placeholder like "N/A" or "[Not provided]".
7. If the text contains no discernible resume content at all, still return the full schema shape with every field empty — do not refuse or explain, just return the empty structure.
8. Do NOT add **bold** markup or any other formatting to the summary or bullets. Bolding is a tailoring signal added later for a specific job posting — it has no place in a base resume, which should be a plain, faithful copy of the source text.

Return only the structured JSON object, with no markdown fence around it.`;

/**
 * RESUME_SCHEMA's own field descriptions were written for the tailoring task
 * and explicitly instruct the model to wrap matched keywords in
 * **double asterisks** — reusing that schema as-is for parsing doesn't just
 * fail to forbid bolding, it actively told the model to add it (confirmed by
 * a real test extraction coming back with ** markers in the summary and
 * bullets). Deep-clone and override just those two descriptions rather than
 * fork the whole ~100-line schema, so the two tasks structurally can never
 * drift apart on the actual Resume shape.
 */
function buildParseResumeSchema(): typeof RESUME_SCHEMA {
  const schema = JSON.parse(JSON.stringify(RESUME_SCHEMA)) as typeof RESUME_SCHEMA;
  (schema.properties.summary as { description: string }).description =
    "Copy the professional summary/objective as written in the source text, if present. Plain text — no bolding, no formatting.";
  (
    schema.properties.experience.items.properties.bullets.items as {
      description: string;
    }
  ).description =
    "Copy each bullet as written in the source. Plain text — no bolding, no formatting; this is extraction, not tailoring.";
  return schema;
}

export const PARSE_OUTPUT_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["resume"],
  properties: {
    resume: buildParseResumeSchema(),
  },
} as const;

/** For OpenAI-compatible providers that only guarantee "some JSON object". */
export const PARSE_SCHEMA_INSTRUCTION = `Return a single JSON object with EXACTLY this shape — no extra keys, no markdown fence:

{
  "resume": {
    "name": string,
    "title": string,
    "contact": { "email": string, "phone": string, "location": string,
                 "links": [ { "label": string, "url": string } ] },
    "summary": string,
    "skills": [ { "label": string, "value": string } ],
    "experience": [ { "role": string, "company": string, "dates": string,
                      "location": string, "bullets": [ string ] } ],
    "education": [ { "degree": string, "institution": string, "dates": string,
                     "location": string } ],
    "projects": [ { "name": string, "stack": string, "bullets": [ string ] } ],
    "certifications": [ { "name": string, "issuer": string, "date": string } ]
  }
}

Every field is required. Use "" or [] for anything not present in the source text — never omit a key.`;
