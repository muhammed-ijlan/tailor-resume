import type { Resume } from "./types";

/**
 * Seed for a brand-new account. Deliberately blank aside from what Google's
 * profile already told us (name/email) — this is a multi-tenant product now,
 * so no user's default resume should start out as someone else's real CV.
 */
export function createEmptyResume(name?: string | null, email?: string | null): Resume {
  return {
    name: name ?? "",
    title: "",
    contact: {
      email: email ?? "",
      phone: "",
      location: "",
      links: [],
    },
    summary: "",
    skills: [],
    experience: [],
    education: [],
    projects: [],
    certifications: [],
  };
}
