import Anthropic from "@anthropic-ai/sdk";
import {
  buildUserContent,
  OUTPUT_SCHEMA,
  SYSTEM_PROMPT,
  type ProviderResponse,
  type TailorResult,
} from "../tailorPrompt";
import type { Resume } from "../types";

const MODEL = process.env.ANTHROPIC_MODEL ?? "claude-opus-4-8";

/**
 * The low-level call every Claude task shares — tailoring and resume parsing
 * differ only in the prompt/schema/input passed in here.
 */
async function callAnthropic(
  systemPrompt: string,
  userContent: string,
  schema: Record<string, unknown>,
): Promise<{ text: string; model: string }> {
  const client = new Anthropic();

  // Streamed so a long adaptive-thinking turn can't trip the HTTP timeout.
  const stream = client.messages.stream({
    model: MODEL,
    max_tokens: 32000,
    system: [
      {
        type: "text",
        text: systemPrompt,
        // Stable prefix — cached across every run that shares this prompt.
        cache_control: { type: "ephemeral" },
      },
    ],
    thinking: { type: "adaptive" },
    output_config: {
      effort: "high",
      format: { type: "json_schema", schema },
    },
    messages: [{ role: "user", content: userContent }],
  });

  const message = await stream.finalMessage();

  if (message.stop_reason === "refusal") {
    throw new Error("The model declined this request.");
  }

  const textBlock = message.content.find((block) => block.type === "text");
  if (!textBlock || textBlock.type !== "text") {
    throw new Error("Claude returned no text content.");
  }

  return { text: textBlock.text, model: MODEL };
}

export async function tailorWithAnthropic(
  resume: Resume,
  jobDescription: string,
): Promise<ProviderResponse> {
  const { text, model } = await callAnthropic(
    SYSTEM_PROMPT,
    buildUserContent(resume, jobDescription),
    OUTPUT_SCHEMA,
  );
  return {
    result: JSON.parse(text) as TailorResult,
    meta: { provider: "anthropic", model },
  };
}

export async function parseResumeWithAnthropic(
  systemPrompt: string,
  rawText: string,
  schema: Record<string, unknown>,
): Promise<{ text: string; model: string }> {
  return callAnthropic(systemPrompt, rawText, schema);
}
