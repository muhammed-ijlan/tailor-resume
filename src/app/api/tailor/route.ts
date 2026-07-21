import { NextResponse } from "next/server";
import { tailorWithAnthropic } from "@/lib/providers/anthropic";
import { tailorWithGemini } from "@/lib/providers/gemini";
import type { Resume } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 300;

type TailorRequest = {
  resume: Resume;
  jobDescription: string;
};

/**
 * Whichever key is present wins, Gemini first — it is the free one, so a user
 * who has both configured shouldn't be spending credits by accident.
 */
function selectProvider() {
  if (process.env.GEMINI_API_KEY) return tailorWithGemini;
  if (process.env.ANTHROPIC_API_KEY) return tailorWithAnthropic;
  return null;
}

export async function POST(request: Request) {
  const tailor = selectProvider();
  if (!tailor) {
    return NextResponse.json(
      {
        error:
          "No API key configured. Add GEMINI_API_KEY (free — aistudio.google.com/apikey) or ANTHROPIC_API_KEY to .env.local, then restart the dev server.",
      },
      { status: 500 },
    );
  }

  let body: TailorRequest;
  try {
    body = (await request.json()) as TailorRequest;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const { resume, jobDescription } = body;
  if (!resume || !jobDescription?.trim()) {
    return NextResponse.json(
      { error: "Both resume and jobDescription are required." },
      { status: 400 },
    );
  }

  try {
    const { result, meta } = await tailor(resume, jobDescription);
    return NextResponse.json({ ...result, meta });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unknown error.";

    // Surface the two failures users actually hit, in their own words.
    if (/rate limit|quota|RESOURCE_EXHAUSTED|429/i.test(message)) {
      return NextResponse.json(
        {
          error:
            "Hit the provider's rate limit. On Gemini's free tier that resets within a minute — wait and try again.",
        },
        { status: 429 },
      );
    }
    if (/credit balance|api key|API_KEY_INVALID|401|403/i.test(message)) {
      return NextResponse.json(
        { error: `Provider rejected the key or the account: ${message}` },
        { status: 401 },
      );
    }

    return NextResponse.json({ error: message }, { status: 502 });
  }
}
