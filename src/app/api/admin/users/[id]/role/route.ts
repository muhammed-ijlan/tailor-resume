import { NextResponse } from "next/server";
import { getSession } from "@/lib/dal";
import { setUserRole } from "@/lib/db/admin.server";

export const runtime = "nodejs";

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getSession();
  if (!session?.user || session.user.role !== "ADMIN") {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  const { id } = await params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const role = (body as { role?: string })?.role;
  if (role !== "USER" && role !== "ADMIN") {
    return NextResponse.json({ error: 'role must be "USER" or "ADMIN".' }, { status: 400 });
  }

  // An admin can't demote the account they're currently signed in as — every
  // deployment must always keep at least one working admin session.
  if (id === session.user.id && role !== "ADMIN") {
    return NextResponse.json(
      { error: "You can't remove your own admin access." },
      { status: 400 },
    );
  }

  await setUserRole(id, role);
  return NextResponse.json({ ok: true });
}
