import "server-only";

import { cache } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";

/**
 * Data Access Layer: the single place session/authorization checks happen,
 * per Next's own guidance ("perform security checks as close as possible to
 * your data source"). Route handlers and server components call these
 * instead of `auth()` directly, so a check can never be silently skipped by
 * a new call site. `cache()` memoizes per request — calling `getSession()`
 * from ten places in one render does one lookup, not ten.
 */
export const getSession = cache(async () => auth());

/** Use in a Server Component to redirect anonymous visitors to sign-in. */
export async function requireUser() {
  const session = await getSession();
  if (!session?.user) redirect("/");
  return session.user;
}

/** Use in a Server Component to redirect anyone who isn't an admin. */
export async function requireAdmin() {
  const user = await requireUser();
  if (user.role !== "ADMIN") redirect("/");
  return user;
}

/**
 * Route-handler variant: returns null instead of redirecting, so the caller
 * can respond with a proper 401/403 JSON body (a redirect makes no sense for
 * a fetch() call from client code).
 */
export async function currentUser() {
  const session = await getSession();
  return session?.user ?? null;
}
