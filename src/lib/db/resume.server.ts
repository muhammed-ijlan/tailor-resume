import "server-only";

import { prisma } from "@/lib/prisma";
import { createEmptyResume } from "@/lib/emptyResume";
import type { AtsScore, Resume, TailoredVersion } from "@/lib/types";

/**
 * Every function here takes the caller's userId explicitly and scopes every
 * query to it — there is no "get resume by id" that a route could accidentally
 * call with someone else's id. That makes cross-user data leaks a type error
 * to introduce, not just a code-review miss.
 */

export async function getOrCreateBaseResume(
  userId: string,
  name?: string | null,
  email?: string | null,
): Promise<Resume> {
  const existing = await prisma.baseResume.findUnique({ where: { userId } });
  if (existing) return existing.data as unknown as Resume;

  const seed = createEmptyResume(name, email);
  await prisma.baseResume.create({
    data: { userId, data: seed as object },
  });
  return seed;
}

export async function updateBaseResume(
  userId: string,
  resume: Resume,
): Promise<Resume> {
  await prisma.baseResume.upsert({
    where: { userId },
    create: { userId, data: resume as object },
    update: { data: resume as object },
  });
  return resume;
}

function toTailoredVersion(row: {
  id: string;
  jobTitle: string;
  company: string;
  jobDescription: string;
  resume: unknown;
  coverLetter: string;
  changeLog: unknown;
  score: unknown;
  provider: string;
  model: string;
  createdAt: Date;
}): TailoredVersion {
  return {
    id: row.id,
    jobTitle: row.jobTitle,
    company: row.company,
    jobDescription: row.jobDescription,
    resume: row.resume as Resume,
    coverLetter: row.coverLetter,
    changeLog: row.changeLog as string[],
    score: row.score as AtsScore,
    createdAt: row.createdAt.toISOString(),
    meta: { provider: row.provider, model: row.model },
  };
}

export async function listVersions(userId: string): Promise<TailoredVersion[]> {
  const rows = await prisma.tailoredVersion.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
  });
  return rows.map(toTailoredVersion);
}

export async function createVersion(
  userId: string,
  data: {
    jobTitle: string;
    company: string;
    jobDescription: string;
    resume: Resume;
    coverLetter: string;
    changeLog: string[];
    score: AtsScore;
    provider: string;
    model: string;
  },
): Promise<TailoredVersion> {
  const row = await prisma.tailoredVersion.create({
    data: {
      userId,
      jobTitle: data.jobTitle,
      company: data.company,
      jobDescription: data.jobDescription,
      resume: data.resume as object,
      coverLetter: data.coverLetter,
      changeLog: data.changeLog,
      score: data.score as object,
      provider: data.provider,
      model: data.model,
    },
  });
  return toTailoredVersion(row);
}

/**
 * Deletes only if `versionId` belongs to `userId` — `deleteMany` with both
 * conditions in the `where` clause means a request for someone else's version
 * matches zero rows instead of throwing a not-found, which is exactly the
 * "fail closed, not with an error that leaks whether the id exists" behavior
 * we want here.
 */
export async function deleteVersion(userId: string, versionId: string): Promise<void> {
  await prisma.tailoredVersion.deleteMany({
    where: { id: versionId, userId },
  });
}
