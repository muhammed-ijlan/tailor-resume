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
 * resume parsing differ only in the system/user content passed in here.
 */
async function callOpenAiCompatible(
  systemPrompt: string,
  userContent: string,
  config: OpenAiCompatibleConfig,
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
      max_tokens: 8000,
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

export async function tailorWithOpenAiCompatible(
  resume: Resume,
  jobDescription: string,
  config: OpenAiCompatibleConfig,
): Promise<ProviderResponse> {
  const content = await callOpenAiCompatible(
    `${SYSTEM_PROMPT}\n\n${SCHEMA_INSTRUCTION}`,
    buildUserContent(resume, jobDescription),
    config,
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

/**
 * Generic parse entry point — the resume-parse call site JSON.parses the
 * returned text itself (schema differs from the tailor task's).
 */
export async function callOpenAiCompatibleRaw(
  systemPrompt: string,
  userContent: string,
  config: OpenAiCompatibleConfig,
): Promise<string> {
  const content = await callOpenAiCompatible(systemPrompt, userContent, config);
  return extractJson(content);
}
