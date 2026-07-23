import { NextResponse } from "next/server";
import { currentUser } from "@/lib/dal";
import {
  extractResumeText,
  normalizeResumePastedText,
} from "@/lib/extractResumeText.server";
import { pickDefaultProvider, runResumeParse, type ProviderId } from "@/lib/providers";
import { translateProviderError } from "@/lib/providers/errorMessage";

export const runtime = "nodejs";
export const maxDuration = 120;

export async function POST(request: Request) {
  const user = await currentUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Expected a multipart form with a file or pasted text." },
      { status: 400 },
    );
  }

  const file = form.get("file");
  const pastedText = form.get("text");
  const providerId = (form.get("provider") as ProviderId | null) ?? pickDefaultProvider();

  if (!providerId) {
    return NextResponse.json(
      {
        error:
          "No AI key configured for this app yet. Ask the site owner to add one.",
      },
      { status: 500 },
    );
  }

  let rawText: string;
  try {
    if (file instanceof File && file.size > 0) {
      rawText = await extractResumeText(file);
    } else if (typeof pastedText === "string" && pastedText.trim()) {
      rawText = normalizeResumePastedText(pastedText);
    } else {
      return NextResponse.json(
        { error: "Upload a resume file or paste the text." },
        { status: 400 },
      );
    }
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Couldn't read that file." },
      { status: 400 },
    );
  }

  try {
    const { resume, meta } = await runResumeParse(providerId, rawText);
    // Not persisted here — the client shows this in the editor for the user to
    // review before it becomes their real base resume via PUT /api/resume.
    return NextResponse.json({ resume, meta });
  } catch (error) {
    const { message, status } = translateProviderError(error);
    return NextResponse.json({ error: message }, { status });
  }
}
