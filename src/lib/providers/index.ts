import type { ProviderResponse } from "../tailorPrompt";
import type { Resume } from "../types";
import { tailorWithAnthropic } from "./anthropic";
import { tailorWithGemini } from "./gemini";
import { tailorWithOpenAiCompatible } from "./openaiCompatible";

/**
 * Single source of truth for which AI backends exist, whether each is usable
 * (its key is set), and how to run it. The route and the UI both read from
 * here, so a provider can never appear in the picker without being runnable.
 */

export type ProviderId =
  | "gemini"
  | "groq"
  | "cerebras"
  | "openrouter"
  | "anthropic";

export type ProviderInfo = {
  id: ProviderId;
  label: string;
  /** Shown in the picker so the user knows what they're choosing. */
  model: string;
  free: boolean;
  available: boolean;
  /** Where to get a key, surfaced when the provider isn't configured. */
  keyHint: string;
};

type Runner = (resume: Resume, jd: string) => Promise<ProviderResponse>;

type ProviderDef = Omit<ProviderInfo, "available"> & {
  isConfigured: () => boolean;
  run: Runner;
};

const DEFS: ProviderDef[] = [
  {
    id: "gemini",
    label: "Google Gemini",
    model: process.env.GEMINI_MODEL ?? "gemini-3.6-flash",
    free: true,
    keyHint: "aistudio.google.com/apikey — free, no card",
    isConfigured: () => !!process.env.GEMINI_API_KEY,
    run: (resume, jd) => tailorWithGemini(resume, jd),
  },
  {
    id: "groq",
    label: "Groq",
    model: process.env.GROQ_MODEL ?? "openai/gpt-oss-120b",
    free: true,
    keyHint: "console.groq.com/keys — free, no card",
    isConfigured: () => !!process.env.GROQ_API_KEY,
    run: (resume, jd) =>
      tailorWithOpenAiCompatible(resume, jd, {
        provider: "groq",
        baseUrl: "https://api.groq.com/openai/v1/chat/completions",
        apiKey: process.env.GROQ_API_KEY!,
        model: process.env.GROQ_MODEL ?? "openai/gpt-oss-120b",
      }),
  },
  {
    id: "cerebras",
    label: "Cerebras",
    model: process.env.CEREBRAS_MODEL ?? "gpt-oss-120b",
    free: true,
    keyHint: "cloud.cerebras.ai — free, no card",
    isConfigured: () => !!process.env.CEREBRAS_API_KEY,
    run: (resume, jd) =>
      tailorWithOpenAiCompatible(resume, jd, {
        provider: "cerebras",
        baseUrl: "https://api.cerebras.ai/v1/chat/completions",
        apiKey: process.env.CEREBRAS_API_KEY!,
        model: process.env.CEREBRAS_MODEL ?? "gpt-oss-120b",
      }),
  },
  {
    id: "openrouter",
    label: "OpenRouter",
    model: process.env.OPENROUTER_MODEL ?? "meta-llama/llama-3.3-70b-instruct:free",
    free: true,
    keyHint: "openrouter.ai/keys — free models, no card",
    isConfigured: () => !!process.env.OPENROUTER_API_KEY,
    run: (resume, jd) =>
      tailorWithOpenAiCompatible(resume, jd, {
        provider: "openrouter",
        baseUrl: "https://openrouter.ai/api/v1/chat/completions",
        apiKey: process.env.OPENROUTER_API_KEY!,
        model:
          process.env.OPENROUTER_MODEL ??
          "meta-llama/llama-3.3-70b-instruct:free",
        extraHeaders: {
          "HTTP-Referer": "http://localhost:3000",
          "X-Title": "CV Tailor",
        },
      }),
  },
  {
    id: "anthropic",
    label: "Claude (paid)",
    model: process.env.ANTHROPIC_MODEL ?? "claude-opus-4-8",
    free: false,
    keyHint: "console.anthropic.com — needs credits",
    isConfigured: () => !!process.env.ANTHROPIC_API_KEY,
    run: (resume, jd) => tailorWithAnthropic(resume, jd),
  },
];

/** Free providers first, so auto-select never spends money when it needn't. */
const ORDER: ProviderId[] = [
  "gemini",
  "groq",
  "cerebras",
  "openrouter",
  "anthropic",
];

export function listProviders(): ProviderInfo[] {
  return ORDER.map((id) => {
    const def = DEFS.find((d) => d.id === id)!;
    const { isConfigured, run: _run, ...info } = def;
    void _run;
    return { ...info, available: isConfigured() };
  });
}

export function pickDefaultProvider(): ProviderId | null {
  for (const id of ORDER) {
    const def = DEFS.find((d) => d.id === id)!;
    if (def.isConfigured()) return id;
  }
  return null;
}

export async function runProvider(
  id: ProviderId,
  resume: Resume,
  jobDescription: string,
): Promise<ProviderResponse> {
  const def = DEFS.find((d) => d.id === id);
  if (!def) throw new Error(`Unknown provider: ${id}`);
  if (!def.isConfigured()) {
    throw new Error(
      `${def.label} is not configured. Add its key (${def.keyHint}) to .env.local.`,
    );
  }
  return def.run(resume, jobDescription);
}
