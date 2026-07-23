import { NextResponse } from "next/server";
import { currentUser } from "@/lib/dal";
import { listVersions } from "@/lib/db/resume.server";

export const runtime = "nodejs";

export async function GET() {
  const user = await currentUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }
  const versions = await listVersions(user.id);
  return NextResponse.json({ versions });
}
