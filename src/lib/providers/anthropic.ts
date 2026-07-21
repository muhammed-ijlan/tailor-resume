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

export async function tailorWithAnthropic(
  resume: Resume,
  jobDescription: string,
): Promise<ProviderResponse> {
  const client = new Anthropic();

  // Streamed so a long adaptive-thinking turn can't trip the HTTP timeout.
  const stream = client.messages.stream({
    model: MODEL,
    max_tokens: 32000,
    system: [
      {
        type: "text",
        text: SYSTEM_PROMPT,
        // Stable prefix — cached across every tailor run.
        cache_control: { type: "ephemeral" },
      },
    ],
    thinking: { type: "adaptive" },
    output_config: {
      effort: "high",
      format: { type: "json_schema", schema: OUTPUT_SCHEMA },
    },
    messages: [
      { role: "user", content: buildUserContent(resume, jobDescription) },
    ],
  });

  const message = await stream.finalMessage();

  if (message.stop_reason === "refusal") {
    throw new Error("The model declined this request.");
  }

  const textBlock = message.content.find((block) => block.type === "text");
  if (!textBlock || textBlock.type !== "text") {
    throw new Error("Claude returned no text content.");
  }

  return {
    result: JSON.parse(textBlock.text) as TailorResult,
    meta: { provider: "anthropic", model: MODEL },
  };
}
