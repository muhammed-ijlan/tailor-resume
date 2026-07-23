import { NextResponse } from "next/server";
import {
  listProviders,
  pickDefaultProvider,
  runProvider,
  type ProviderId,
} from "@/lib/providers";
import type { Resume } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 300;

type TailorRequest = {
  resume: Resume;
  jobDescription: string;
  /** Optional — omit to let the server pick the first available free provider. */
  provider?: ProviderId;
};

/** GET → which providers exist and which are usable, for the UI's picker. */
export function GET() {
  return NextResponse.json({
    providers: listProviders(),
    default: pickDefaultProvider(),
  });
}

export async function POST(request: Request) {
  let body: TailorRequest;
  try {
    body = (await request.json()) as TailorRequest;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const { resume, jobDescription, provider } = body;
  if (!resume || !jobDescription?.trim()) {
    return NextResponse.json(
      { error: "Both resume and jobDescription are required." },
      { status: 400 },
    );
  }

  const chosen = provider ?? pickDefaultProvider();
  if (!chosen) {
    return NextResponse.json(
      {
        error:
          "No API key configured. Add a free key — GEMINI_API_KEY (aistudio.google.com/apikey), GROQ_API_KEY (console.groq.com/keys), or OPENROUTER_API_KEY — to .env.local and restart the dev server.",
      },
      { status: 500 },
    );
  }

  try {
    const { result, meta } = await runProvider(chosen, resume, jobDescription);
    return NextResponse.json({ ...result, meta });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error.";

    // Translate the two failures users actually hit into plain guidance.
    if (/rate limit|quota|RESOURCE_EXHAUSTED|429|too many requests/i.test(message)) {
      return NextResponse.json(
        {
          error:
            "Hit this provider's rate limit. Wait a minute and retry, or switch to another provider in the picker.",
        },
        { status: 429 },
      );
    }
    if (/credit balance|api key|API_KEY_INVALID|unauthorized|401|403/i.test(message)) {
      return NextResponse.json(
        { error: `Provider rejected the key or account: ${message}` },
        { status: 401 },
      );
    }

    return NextResponse.json({ error: message }, { status: 502 });
  }
}
