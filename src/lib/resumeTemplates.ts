export const resumeTemplates = [
  { name: "Classic", font: "Calibri", fallback: "sans-serif", centered: false, compact: false },
  { name: "LaTeX Serif", font: "Times New Roman", fallback: "serif", centered: false, compact: true },
  { name: "Editorial", font: "Georgia", fallback: "serif", centered: true, compact: false },
  { name: "Compact", font: "Arial", fallback: "sans-serif", centered: false, compact: true },
  { name: "Minimal", font: "Arial", fallback: "sans-serif", centered: true, compact: false },
] as const;

export type ResumeTemplate = (typeof resumeTemplates)[number];
