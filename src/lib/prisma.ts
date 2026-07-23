import { PrismaClient } from "@prisma/client";

/**
 * Standard Next.js singleton: dev hot-reload re-executes this module on every
 * edit, and without caching the instance on `globalThis` each reload opens a
 * fresh connection pool until SQLite starts throwing "too many connections".
 */
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma = globalForPrisma.prisma ?? new PrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
