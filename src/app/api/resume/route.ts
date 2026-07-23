import { NextResponse } from "next/server";
import { currentUser } from "@/lib/dal";
import { getOrCreateBaseResume, updateBaseResume } from "@/lib/db/resume.server";
import type { Resume } from "@/lib/types";

export const runtime = "nodejs";

function isValidResume(value: unknown): value is Resume {
  if (!value || typeof value !== "object") return false;
  const r = value as Partial<Resume>;
  return typeof r.name === "string" && Array.isArray(r.experience);
}

export async function GET() {
  const user = await currentUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }
  const resume = await getOrCreateBaseResume(user.id, user.name, user.email);
  return NextResponse.json({ resume });
}

export async function PUT(request: Request) {
  const user = await currentUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const resume = (body as { resume?: unknown })?.resume;
  if (!isValidResume(resume)) {
    return NextResponse.json(
      { error: "Resume is missing required fields (name, experience)." },
      { status: 400 },
    );
  }

  const saved = await updateBaseResume(user.id, resume);
  return NextResponse.json({ resume: saved });
}
