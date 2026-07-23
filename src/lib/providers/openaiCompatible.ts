import {
  buildUserContent,
  SCHEMA_INSTRUCTION,
  SYSTEM_PROMPT,
  type ProviderResponse,
  type TailorResult,
} from "../tailorPrompt";
import type { Resume } from "../types";

/**
 * One adapter for every OpenAI-compatible chat endpoint (Groq, OpenRouter, and
 * anything else that speaks /chat/completions). No SDK — the request shape is
 * stable and a bare fetch keeps the dependency list short.
 */
export type OpenAiCompatibleConfig = {
  provider: string;
  baseUrl: string;
  apiKey: string;
  model: string;
  /** OpenRouter asks for these; harmless elsewhere. */
  extraHeaders?: Record<string, string>;
};

/** Models sometimes wrap JSON in ```json fences despite being told not to. */
function extractJson(raw: string): string {
  const trimmed = raw.trim();
  const fence = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) return fence[1].trim();
  // Otherwise take from the first brace to the last — tolerates stray prose.
  const start = trimmed.indexOf("{");
  const end = trimmed.lastIndexOf("}");
  if (start !== -1 && end > start) return trimmed.slice(start, end + 1);
  return trimmed;
}

/**
 * The low-level call every OpenAI-compatible task shares — tailoring and
 * resume parsing differ only in the system/user content and how much output
 * room each realistically needs.
 *
 * `maxTokens` matters more here than it looks: some free tiers (Groq's
 * `gpt-oss-120b` at 8000 TPM, in particular) count the REQUESTED max_tokens
 * against the per-minute budget, not just what's actually generated — so
 * asking for a flat 8000 every time left no room for the prompt itself and
 * a completely ordinary request could 429 with "Requested 9643, Limit 8000".
 * Sizing this to what the task actually needs (see call sites) fixes that for
 * the common case; it can't fully protect against an unusually long resume
 * pushing the *input* alone past a low TPM ceiling — that's a genuine
 * provider-capacity limit, not something request tuning can solve, so the
 * route layer also gives a clearer error for that case (see route.ts).
 */
async function callOpenAiCompatible(
  systemPrompt: string,
  userContent: string,
  config: OpenAiCompatibleConfig,
  maxTokens: number,
): Promise<string> {
  const response = await fetch(config.baseUrl, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${config.apiKey}`,
      ...config.extraHeaders,
    },
    body: JSON.stringify({
      model: config.model,
      max_tokens: maxTokens,
      temperature: 0.4,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userContent },
      ],
    }),
  });

  const data = await response.json();

  if (!response.ok) {
    const message =
      data?.error?.message ?? `HTTP ${response.status} from ${config.provider}`;
    throw new Error(message);
  }

  const content: string | undefined = data?.choices?.[0]?.message?.content;
  if (!content) {
    // Some providers surface a truncation or filter reason here.
    const reason = data?.choices?.[0]?.finish_reason;
    throw new Error(
      `${config.provider} returned no content${reason ? ` (finish_reason: ${reason})` : ""}.`,
    );
  }
  return content;
}

// A tailored resume + cover letter + changeLog realistically runs
// 1500-3500 tokens; 4000 leaves generous headroom without needlessly eating
// into a low-TPM free tier's budget the way a flat 8000 did.
const TAILOR_MAX_TOKENS = 4000;

export async function tailorWithOpenAiCompatible(
  resume: Resume,
  jobDescription: string,
  config: OpenAiCompatibleConfig,
): Promise<ProviderResponse> {
  const content = await callOpenAiCompatible(
    `${SYSTEM_PROMPT}\n\n${SCHEMA_INSTRUCTION}`,
    buildUserContent(resume, jobDescription),
    config,
    TAILOR_MAX_TOKENS,
  );

  let result: TailorResult;
  try {
    result = JSON.parse(extractJson(content)) as TailorResult;
  } catch {
    throw new Error(
      `${config.provider} did not return valid JSON. Try again or switch models.`,
    );
  }

  return { result, meta: { provider: config.provider, model: config.model } };
}

// A parsed resume alone (no cover letter, no changeLog) is smaller than the
// tailor task's output — most of the free-tier TPM budget should go to the
// input, since a long uploaded resume is exactly what's likely to be big.
const PARSE_MAX_TOKENS = 3000;

/**
 * Generic parse entry point — the resume-parse call site JSON.parses the
 * returned text itself (schema differs from the tailor task's).
 */
export async function callOpenAiCompatibleRaw(
  systemPrompt: string,
  userContent: string,
  config: OpenAiCompatibleConfig,
): Promise<string> {
  const content = await callOpenAiCompatible(
    systemPrompt,
    userContent,
    config,
    PARSE_MAX_TOKENS,
  );
  return extractJson(content);
}
