import type { Role } from "@prisma/client";
import type { DefaultSession } from "next-auth";

/**
 * Auth.js's default session/user types don't know about our Prisma `role`
 * column or expose the user id on `session.user`. Augmenting here — rather
 * than casting at every call site — makes `session.user.id/role` type-safe
 * everywhere they're read.
 */
declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      role: Role;
    } & DefaultSession["user"];
  }
}

declare module "@auth/core/adapters" {
  interface AdapterUser {
    role: Role;
  }
}
