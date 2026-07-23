import { NextResponse } from "next/server";
import { currentUser } from "@/lib/dal";
import { deleteVersion } from "@/lib/db/resume.server";

export const runtime = "nodejs";

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await currentUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }
  const { id } = await params;
  // Scoped to (id, userId) together — deleting someone else's version id
  // matches zero rows rather than erroring, so it can't be used to probe
  // whether an id exists.
  await deleteVersion(user.id, id);
  return NextResponse.json({ ok: true });
}
