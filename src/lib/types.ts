/**
 * Text in `summary` and in experience/project bullets may contain `**bold**`
 * markers. The renderer turns those into <strong> the same way the reference
 * template does — this is how matched JD keywords get visually highlighted for
 * the human reader without breaking ATS text extraction.
 */

export type ContactLink = {
  label: string;
  url: string;
};

export type Contact = {
  email: string;
  phone: string;
  location: string;
  links: ContactLink[];
};

export type SkillGroup = {
  /** e.g. "Frontend" — rendered bold, followed by a colon */
  label: string;
  /** comma-separated list */
  value: string;
};

export type ExperienceEntry = {
  role: string;
  company: string;
  /** e.g. "Dec 2025 - Jun 2026" */
  dates: string;
  location: string;
  bullets: string[];
};

export type EducationEntry = {
  degree: string;
  institution: string;
  dates: string;
  location: string;
};

export type ProjectEntry = {
  name: string;
  /** e.g. "React, Node.js" — shown after the name */
  stack?: string;
  bullets: string[];
};

export type CertificationEntry = {
  name: string;
  issuer?: string;
  date?: string;
};

export type Resume = {
  name: string;
  title: string;
  contact: Contact;
  summary: string;
  skills: SkillGroup[];
  experience: ExperienceEntry[];
  education: EducationEntry[];
  projects: ProjectEntry[];
  certifications: CertificationEntry[];
};

export type TailoredVersion = {
  id: string;
  /** Job title pulled out of the posting, used as the saved-version label */
  jobTitle: string;
  company: string;
  createdAt: string;
  jobDescription: string;
  resume: Resume;
  coverLetter: string;
  score: AtsScore;
  /** What the model changed, for the diff panel */
  changeLog: string[];
  /** Which AI backend produced this version — shown so runs are comparable */
  meta?: { provider: string; model: string };
};

export type ProviderInfo = {
  id: string;
  label: string;
  model: string;
  free: boolean;
  available: boolean;
  keyHint: string;
};

export type KeywordHit = {
  keyword: string;
  weight: number;
  matched: boolean;
};

export type AtsScore = {
  /** 0-100 */
  total: number;
  keywordScore: number;
  structureScore: number;
  matched: string[];
  missing: string[];
  hits: KeywordHit[];
  notes: string[];
};
