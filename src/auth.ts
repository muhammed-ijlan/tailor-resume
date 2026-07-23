import { PrismaAdapter } from "@auth/prisma-adapter";
import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import { prisma } from "@/lib/prisma";

function adminEmails(): string[] {
  return (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(prisma),
  // Database sessions (the adapter's default) rather than JWT: the point of
  // this rebuild is that user state lives in the DB, and the admin panel
  // should see real, revocable sessions rather than opaque signed tokens.
  session: { strategy: "database" },
  providers: [Google],
  callbacks: {
    /**
     * With the database strategy this receives the Prisma `User` row (not a
     * JWT payload). We use it to (a) expose id/role onto session.user, and
     * (b) self-heal the very first admin: promoting by email means the
     * product owner never has to hand-edit the database to get in.
     */
    async session({ session, user }) {
      const shouldBeAdmin = adminEmails().includes(
        (user.email ?? "").toLowerCase(),
      );
      if (shouldBeAdmin && user.role !== "ADMIN") {
        await prisma.user.update({
          where: { id: user.id },
          data: { role: "ADMIN" },
        });
        user.role = "ADMIN";
      }
      session.user.id = user.id;
      session.user.role = user.role;
      return session;
    },
  },
  pages: {
    // Skip Auth.js's generic provider-list page — our own sign-in screen
    // calls signIn("google") directly, so this is only reached on error.
    error: "/",
  },
});
