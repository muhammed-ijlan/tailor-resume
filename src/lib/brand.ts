/**
 * Single source of truth for product identity — name, copy, and links to the
 * author's other work. Everything user-facing (metadata, header, landing
 * page, generated icon/OG image) reads from here, so a future rename or copy
 * tweak never means hunting across files for the old name.
 */
export const BRAND = {
  name: "Resumatic",
  tagline: "Unlimited ATS resume tailoring",
  description:
    "Paste a job description and get your resume rewritten to match it, a real ATS score, and a cover letter — powered by free AI, unlimited runs, no subscription.",
  /** Letter used in the generated favicon/OG mark. */
  monogram: "R",
  authorName: "Muhammed Ijlan",
  authorGithub: "https://github.com/muhammed-ijlan",
  authorPortfolio: "https://ijlan.dev",
  /** No custom domain yet — this is the real deployed origin. */
  url: "https://tailor-resume-beta.vercel.app",
} as const;
