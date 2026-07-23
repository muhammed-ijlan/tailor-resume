import { NextResponse } from "next/server";
import { scoreResume } from "@/lib/ats";
import { currentUser } from "@/lib/dal";
import { createVersion, getOrCreateBaseResume } from "@/lib/db/resume.server";
import {
  listProviders,
  pickDefaultProvider,
  runProvider,
  type ProviderId,
} from "@/lib/providers";

export const runtime = "nodejs";
export const maxDuration = 300;

type TailorRequest = {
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
  const user = await currentUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in to tailor a resume." }, { status: 401 });
  }

  let body: TailorRequest;
  try {
    body = (await request.json()) as TailorRequest;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const { jobDescription, provider } = body;
  if (!jobDescription?.trim()) {
    return NextResponse.json({ error: "jobDescription is required." }, { status: 400 });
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

  // The resume tailored is always the user's own stored CV — never whatever a
  // client happens to send — so what the admin sees is guaranteed to be a
  // real tailoring of that user's real data.
  const resume = await getOrCreateBaseResume(user.id, user.name, user.email);

  try {
    const { result, meta } = await runProvider(chosen, resume, jobDescription);

    // Scored server-side once, here, so the number stored is the same one the
    // admin panel and the user's own UI both read — no client-side recompute
    // that could drift from what's persisted.
    const score = scoreResume(result.resume, jobDescription);

    const version = await createVersion(user.id, {
      jobTitle: result.jobTitle || "Untitled role",
      company: result.company || "",
      jobDescription,
      resume: result.resume,
      coverLetter: result.coverLetter,
      changeLog: result.changeLog ?? [],
      score,
      provider: meta.provider,
      model: meta.model,
    });

    return NextResponse.json(version);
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
