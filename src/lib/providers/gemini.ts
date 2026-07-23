import { GoogleGenAI } from "@google/genai";
import {
  buildUserContent,
  OUTPUT_SCHEMA,
  SYSTEM_PROMPT,
  type ProviderResponse,
  type TailorResult,
} from "../tailorPrompt";
import type { Resume } from "../types";

// Overridable because Google retires model IDs faster than this app will be
// touched. `gemini-flash-latest` is the safe fallback if the pinned one 404s.
const MODEL = process.env.GEMINI_MODEL ?? "gemini-3.6-flash";

/**
 * Gemini's response schema is an OpenAPI 3.0 subset, which does not accept
 * `additionalProperties`. Strip it rather than maintaining a second copy of the
 * schema that could drift from the Anthropic one.
 */
function toGeminiSchema(node: unknown): unknown {
  if (Array.isArray(node)) return node.map(toGeminiSchema);
  if (node && typeof node === "object") {
    return Object.fromEntries(
      Object.entries(node as Record<string, unknown>)
        .filter(([key]) => key !== "additionalProperties")
        .map(([key, value]) => [key, toGeminiSchema(value)]),
    );
  }
  return node;
}

/**
 * The low-level call every Gemini task shares — tailoring and resume parsing
 * differ only in the prompt/schema/input they pass in here.
 */
async function callGemini(
  systemInstruction: string,
  input: string,
  schema: Record<string, unknown>,
): Promise<{ text: string; model: string }> {
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

  const interaction = await ai.interactions.create({
    model: MODEL,
    system_instruction: systemInstruction,
    input,
    response_format: {
      type: "text",
      mime_type: "application/json",
      schema: toGeminiSchema(schema) as Record<string, unknown>,
    },
    generation_config: {
      max_output_tokens: 32000,
      // Flash only accepts "low" and "high" — "medium" is a 400. Low is the
      // right default anyway: the hard thinking (which keywords matter) is
      // already done by the deterministic scorer before we get here.
      thinking_level: process.env.GEMINI_THINKING_LEVEL ?? "low",
    },
  });

  const text = interaction.output_text;
  if (!text) {
    throw new Error(
      "Gemini returned an empty response. This usually means the response hit a safety filter or the token limit.",
    );
  }

  return { text, model: MODEL };
}

export async function tailorWithGemini(
  resume: Resume,
  jobDescription: string,
): Promise<ProviderResponse> {
  const { text, model } = await callGemini(
    SYSTEM_PROMPT,
    buildUserContent(resume, jobDescription),
    OUTPUT_SCHEMA,
  );
  return {
    result: JSON.parse(text) as TailorResult,
    meta: { provider: "gemini", model },
  };
}

export async function parseResumeWithGemini(
  systemPrompt: string,
  rawText: string,
  schema: Record<string, unknown>,
): Promise<{ text: string; model: string }> {
  return callGemini(systemPrompt, rawText, schema);
}
