import "server-only";

import { prisma } from "@/lib/prisma";
import type { AtsScore, Resume, TailoredVersion } from "@/lib/types";

export type AdminUserRow = {
  id: string;
  name: string | null;
  email: string | null;
  image: string | null;
  role: "USER" | "ADMIN";
  createdAt: string;
  versionCount: number;
  lastActivityAt: string | null;
};

/** Every registered user plus the counters the admin table needs — one query. */
export async function listAllUsers(): Promise<AdminUserRow[]> {
  const users = await prisma.user.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      _count: { select: { tailoredVersions: true } },
      tailoredVersions: {
        select: { createdAt: true },
        orderBy: { createdAt: "desc" },
        take: 1,
      },
    },
  });

  return users.map((u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    image: u.image,
    role: u.role,
    createdAt: u.createdAt.toISOString(),
    versionCount: u._count.tailoredVersions,
    lastActivityAt: u.tailoredVersions[0]?.createdAt.toISOString() ?? null,
  }));
}

export type AdminUserDetail = {
  id: string;
  name: string | null;
  email: string | null;
  image: string | null;
  role: "USER" | "ADMIN";
  createdAt: string;
  resume: Resume | null;
  versions: TailoredVersion[];
};

/** Full drill-down for one user: profile, their base resume, every tailored run. */
export async function getUserDetail(userId: string): Promise<AdminUserDetail | null> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      baseResume: true,
      tailoredVersions: { orderBy: { createdAt: "desc" } },
    },
  });
  if (!user) return null;

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    image: user.image,
    role: user.role,
    createdAt: user.createdAt.toISOString(),
    resume: (user.baseResume?.data as Resume | undefined) ?? null,
    versions: user.tailoredVersions.map((v) => ({
      id: v.id,
      jobTitle: v.jobTitle,
      company: v.company,
      jobDescription: v.jobDescription,
      resume: v.resume as Resume,
      coverLetter: v.coverLetter,
      changeLog: v.changeLog as string[],
      score: v.score as AtsScore,
      createdAt: v.createdAt.toISOString(),
      meta: { provider: v.provider, model: v.model },
    })),
  };
}

/** Promote/demote a user. Used from the admin panel's role toggle. */
export async function setUserRole(userId: string, role: "USER" | "ADMIN") {
  await prisma.user.update({ where: { id: userId }, data: { role } });
}
