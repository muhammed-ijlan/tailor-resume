import type { AtsScore, KeywordHit, Resume } from "./types";

/**
 * Deterministic ATS scorer. No model involved — the same resume + JD always
 * produces the same number, which is the whole point: you can tell whether an
 * edit actually helped instead of watching a model's mood change.
 */

/**
 * The skills a job posting can ask for. Keyword extraction scores a resume only
 * against terms in this list — company names, locations, and filler words in
 * the posting are ignored, so "missing" always means a real, addressable gap.
 * Multi-word entries are matched as phrases, longest-first.
 */
const TECH_LEXICON = [
  // languages
  "javascript", "typescript", "python", "java", "kotlin", "swift", "go", "golang", "rust", "ruby", "php", "c#", "c++", "scala", "elixir", "dart", "sql", "html", "html5", "css", "css3", "sass", "scss", "bash", "shell",
  // frontend
  "react", "react.js", "react native", "next.js", "nextjs", "vue", "vue.js", "nuxt", "angular", "svelte", "sveltekit", "redux", "redux toolkit", "zustand", "react query", "tanstack query", "tailwind", "tailwind css", "material ui", "mui", "chakra", "ant design", "antd", "bootstrap", "styled components", "vite", "webpack", "rollup", "babel", "storybook", "framer motion", "three.js", "d3", "wcag", "accessibility", "responsive design", "ssr", "ssg", "isr", "server components", "web components", "pwa", "spa",
  "server side rendering", "client side rendering", "core web vitals", "web vitals", "performance budgets", "lighthouse", "code splitting", "lazy loading", "state management",
  // backend
  "node", "node.js", "nodejs", "express", "express.js", "nestjs", "nest.js", "fastify", "django", "flask", "fastapi", "spring", "spring boot", "laravel", "rails", ".net", "asp.net", "graphql", "apollo", "rest", "rest api", "restful", "grpc", "trpc", "websocket", "websockets", "microservices", "monolith", "serverless", "message queue", "rabbitmq", "kafka", "redis", "celery", "cron",
  // data
  "postgresql", "postgres", "mysql", "mongodb", "mongoose", "prisma", "drizzle", "sqlite", "dynamodb", "firebase", "firestore", "supabase", "elasticsearch", "redis", "snowflake", "bigquery", "etl", "data modeling", "indexing", "query optimization",
  // cloud / devops
  "aws", "azure", "gcp", "google cloud", "ec2", "s3", "lambda", "cloudfront", "rds", "ecs", "eks", "docker", "kubernetes", "k8s", "terraform", "ansible", "jenkins", "github actions", "gitlab ci", "circleci", "ci/cd", "nginx", "linux", "vercel", "netlify", "cloudflare", "datadog", "sentry", "grafana", "prometheus", "observability", "monitoring", "load balancing", "caching", "cdn",
  // testing / quality
  "jest", "vitest", "mocha", "chai", "cypress", "playwright", "selenium", "webdriverio", "testing library", "unit testing", "integration testing", "e2e", "end to end testing", "tdd", "bdd", "code review", "pair programming",
  // practices
  // "solid" is deliberately absent — in postings it is almost always the
  // adjective ("solid understanding of…"), not the design principles.
  "agile", "scrum", "kanban", "jira", "confluence", "git", "github", "gitlab", "bitbucket", "figma", "design system", "clean architecture", "mvc", "oop", "functional programming", "system design", "scalability", "performance optimization", "refactoring", "technical debt", "documentation", "mentoring", "code quality",
  "frontend", "front end", "backend", "back end", "full stack", "fullstack", "web development", "debugging", "deployment", "code review", "unit tests", "microservice", "api", "apis", "sdk", "cli", "ui", "ux",
  // security / auth
  "oauth", "oauth2", "jwt", "sso", "saml", "openid", "2fa", "mfa", "authentication", "authorization", "encryption", "owasp", "penetration testing", "webauthn", "biometric", "rbac",
  // web3 / ai
  "blockchain", "ethereum", "solidity", "web3", "smart contract", "smart contracts", "wagmi", "ethers.js", "web3.js", "metamask", "wallet", "defi", "nft", "wasm", "webassembly",
  "machine learning", "llm", "openai", "anthropic", "claude", "gpt", "rag", "vector database", "embeddings", "prompt engineering", "langchain", "tensorflow", "pytorch", "ai",
  // mobile
  "ios", "android", "flutter", "expo", "app store", "play store",
  // misc roles/domains
  "seo", "analytics", "a/b testing", "stripe", "payments", "e-commerce", "ecommerce", "shopify", "cms", "headless", "saas", "b2b", "b2c", "api integration", "third party integration", "internationalization", "i18n", "localization",
];

/** Terms that mean the same thing to a human reader but not to a substring match. */
const ALIASES: Record<string, string[]> = {
  nodejs: ["node"],
  node: ["nodejs"],
  reactjs: ["react"],
  react: ["reactjs"],
  nextjs: ["next"],
  javascript: ["js", "es6", "ecmascript"],
  typescript: ["ts"],
  postgresql: ["postgres"],
  postgres: ["postgresql"],
  kubernetes: ["k8s"],
  k8s: ["kubernetes"],
  golang: ["go"],
  "ci cd": ["cicd", "continuous integration", "continuous delivery", "continuous deployment"],
  cicd: ["ci cd"],
  "google cloud": ["gcp"],
  gcp: ["google cloud"],
  webassembly: ["wasm"],
  wasm: ["webassembly"],
  e2e: ["end to end"],
  restful: ["rest"],
  "rest api": ["rest", "restful"],
  mui: ["material ui"],
  "material ui": ["mui"],
  antd: ["ant design"],
  ecommerce: ["e commerce"],
};

/** Lowercase, collapse punctuation used inside tech names, squash whitespace. */
function normalizeTerm(input: string): string {
  return input
    .toLowerCase()
    .replace(/[._]/g, "")
    .replace(/[^a-z0-9+#/ -]/g, " ")
    .replace(/[/-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeText(input: string): string {
  return ` ${normalizeTerm(input)} `;
}

export function resumeToPlainText(resume: Resume): string {
  const parts: string[] = [
    resume.name,
    resume.title,
    resume.contact.email,
    resume.contact.location,
    resume.summary,
    ...resume.skills.flatMap((s) => [s.label, s.value]),
    ...resume.experience.flatMap((e) => [
      e.role,
      e.company,
      e.location,
      ...e.bullets,
    ]),
    ...resume.education.flatMap((e) => [e.degree, e.institution, e.location]),
    ...resume.projects.flatMap((p) => [p.name, p.stack ?? "", ...p.bullets]),
    ...resume.certifications.flatMap((c) => [c.name, c.issuer ?? ""]),
  ];
  return parts.join("\n").replace(/\*\*/g, "");
}

/**
 * Turn a normalised keyword ("wcag", "ci cd", "nextjs") into the wording you'd
 * actually write on a resume ("WCAG", "CI/CD", "Next.js"). Used by the
 * "add this skill" affordance so added skills read correctly.
 */
const DISPLAY_NAMES: Record<string, string> = {
  "ci cd": "CI/CD",
  nextjs: "Next.js",
  "next js": "Next.js",
  nodejs: "Node.js",
  "node js": "Node.js",
  typescript: "TypeScript",
  javascript: "JavaScript",
  postgresql: "PostgreSQL",
  mongodb: "MongoDB",
  mysql: "MySQL",
  graphql: "GraphQL",
  restful: "RESTful",
  "rest api": "REST APIs",
  oauth: "OAuth",
  "core web vitals": "Core Web Vitals",
  webassembly: "WebAssembly",
  "material ui": "Material UI",
  "ant design": "Ant Design",
  "tailwind css": "Tailwind CSS",
  "react native": "React Native",
  "full stack": "Full Stack",
  "front end": "Frontend",
  "back end": "Backend",
  "google cloud": "Google Cloud",
  "system design": "System Design",
  "performance optimization": "Performance Optimization",
  "design system": "Design System",
  "clean architecture": "Clean Architecture",
  "web development": "Web Development",
  "unit tests": "Unit Testing",
};

const ACRONYMS = new Set([
  "wcag", "jwt", "sql", "aws", "gcp", "ssr", "ssg", "isr", "api", "apis", "ui",
  "ux", "cli", "sdk", "rest", "css", "html", "html5", "css3", "mvc", "oop",
  "wasm", "k8s", "e2e", "tdd", "bdd", "2fa", "mfa", "sso", "saml", "rbac",
  "seo", "cdn", "orm", "crud", "ci", "cd", "npm", "d3", "mui", "antd", "pwa",
  "spa", "rag", "llm", "gpt", "ai", "ml", "nlp", "etl", "grpc", "trpc", "ios",
]);

export function prettifyKeyword(term: string): string {
  const key = term.trim().toLowerCase();
  if (DISPLAY_NAMES[key]) return DISPLAY_NAMES[key];
  if (ACRONYMS.has(key)) return key.toUpperCase();
  return key
    .split(" ")
    .map((w) => (ACRONYMS.has(w) ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(" ");
}

/**
 * Pull the skills an ATS would key on out of a job description.
 *
 * Deliberately lexicon-driven: keywords are real technologies and skills, not
 * every noun in the posting. An earlier version also kept a generic unigram
 * fallback, but that scooped up the company name ("Careem"), locations, and
 * filler ("platform", "rendering", "discipline") and counted them against the
 * resume — so a CV that genuinely covered every required skill still couldn't
 * reach 100. Scoring only against known skills means the ceiling is reachable
 * when the candidate actually has the skills, and every "missing" entry is a
 * real, addressable gap rather than noise.
 */
export function extractKeywords(
  jd: string,
  limit = 40,
): { term: string; weight: number; count: number }[] {
  const norm = normalizeText(jd);
  const found = new Map<string, { weight: number; count: number }>();

  // Longest-first so "react native" claims its span before "react".
  const phrases = [...TECH_LEXICON]
    .map(normalizeTerm)
    .filter((t) => t.length > 1)
    .sort((a, b) => b.length - a.length);

  let remaining = norm;
  for (const phrase of phrases) {
    const needle = ` ${phrase} `;
    let count = 0;
    let idx = remaining.indexOf(needle);
    while (idx !== -1) {
      count += 1;
      idx = remaining.indexOf(needle, idx + 1);
    }
    if (count > 0) {
      const isMultiWord = phrase.includes(" ");
      found.set(phrase, { weight: isMultiWord ? 4 : 3, count });
      // Blank the span so a shorter lexicon term can't re-match inside it.
      remaining = remaining.split(needle).join("  ");
    }
  }

  return [...found.entries()]
    .map(([term, v]) => ({
      term,
      // Repetition in a posting is a real signal — cap it so one buzzword
      // repeated ten times can't dominate the score.
      weight: v.weight * Math.min(1 + (v.count - 1) * 0.25, 2),
      count: v.count,
    }))
    .sort((a, b) => b.weight - a.weight || a.term.localeCompare(b.term))
    .slice(0, limit);
}

/**
 * Crude suffix stripper. Enough to make "mentoring" in a posting match
 * "Mentored" on a resume — a real ATS does the same normalisation, and without
 * it the missing-keywords list fills up with words the candidate clearly has.
 */
function stem(word: string): string {
  if (word.length <= 4) return word;
  for (const suffix of ["ations", "ation", "ings", "ing", "ies", "ed", "es", "s"]) {
    if (word.endsWith(suffix) && word.length - suffix.length >= 4) {
      const base = word.slice(0, -suffix.length);
      return suffix === "ies" ? `${base}y` : base;
    }
  }
  return word;
}

function stemSet(normalized: string): Set<string> {
  return new Set(normalized.split(" ").filter(Boolean).map(stem));
}

function matchesResume(
  term: string,
  resumeNorm: string,
  resumeStems: Set<string>,
): boolean {
  if (resumeNorm.includes(` ${term} `)) return true;
  for (const alias of ALIASES[term] ?? []) {
    if (resumeNorm.includes(` ${alias} `)) return true;
  }
  // Multi-word terms count as matched if every word appears somewhere.
  if (term.includes(" ")) {
    return term.split(" ").every((w) => resumeStems.has(stem(w)));
  }
  return resumeStems.has(stem(term));
}

const STRONG_VERBS = new Set(
  `architected built led designed implemented developed delivered shipped migrated reduced improved increased optimized automated scaled launched owned drove created established integrated refactored mentored spearheaded introduced streamlined engineered deployed rebuilt modernized cut grew accelerated resolved hardened standardized consolidated`.split(
    /\s+/,
  ),
);

function scoreStructure(resume: Resume): { score: number; notes: string[] } {
  const notes: string[] = [];
  let earned = 0;
  const total = 7;

  const c = resume.contact;
  if (c.email && c.phone && c.location) earned += 1;
  else notes.push("Contact block is missing email, phone, or location.");

  if (resume.summary.split(/\s+/).length >= 25) earned += 1;
  else notes.push("Professional summary is shorter than 25 words.");

  if (resume.skills.length >= 3) earned += 1;
  else notes.push("Fewer than 3 grouped skill lines — ATS keyword density is low.");

  if (resume.experience.length >= 1) earned += 1;
  else notes.push("No experience entries.");

  const bullets = resume.experience.flatMap((e) => e.bullets);
  const strongStarts = bullets.filter((b) => {
    const first = normalizeTerm(b).split(" ")[0] ?? "";
    return STRONG_VERBS.has(first);
  }).length;
  if (bullets.length > 0 && strongStarts / bullets.length >= 0.6) earned += 1;
  else notes.push("Under 60% of bullets open with a strong action verb.");

  const quantified = bullets.filter((b) => /\d/.test(b)).length;
  if (bullets.length > 0 && quantified / bullets.length >= 0.3) earned += 1;
  else notes.push("Under 30% of bullets contain a number or measurable result.");

  if (resume.education.length >= 1) earned += 1;
  else notes.push("No education section.");

  return { score: Math.round((earned / total) * 100), notes };
}

export function scoreResume(resume: Resume, jobDescription: string): AtsScore {
  const keywords = extractKeywords(jobDescription);
  const resumeNorm = normalizeText(resumeToPlainText(resume));
  const resumeStems = stemSet(resumeNorm);

  const hits: KeywordHit[] = keywords.map((k) => ({
    keyword: k.term,
    weight: k.weight,
    matched: matchesResume(k.term, resumeNorm, resumeStems),
  }));

  const totalWeight = hits.reduce((sum, h) => sum + h.weight, 0);
  const matchedWeight = hits
    .filter((h) => h.matched)
    .reduce((sum, h) => sum + h.weight, 0);

  const keywordScore =
    totalWeight === 0 ? 0 : Math.round((matchedWeight / totalWeight) * 100);
  const structure = scoreStructure(resume);

  // Keyword coverage is what actually gates an ATS; structure is the tiebreak.
  const total = Math.round(keywordScore * 0.8 + structure.score * 0.2);

  return {
    total,
    keywordScore,
    structureScore: structure.score,
    matched: hits.filter((h) => h.matched).map((h) => h.keyword),
    missing: hits.filter((h) => !h.matched).map((h) => h.keyword),
    hits,
    notes: structure.notes,
  };
}
