import type { AtsScore, KeywordHit, Resume } from "./types";

/**
 * Deterministic ATS scorer. No model involved — the same resume + JD always
 * produces the same number, which is the whole point: you can tell whether an
 * edit actually helped instead of watching a model's mood change.
 */

const STOPWORDS = new Set(
  `a about above after again against all am an and any are aren as at be because been before being below between both but by can cannot could couldn did didn do does doesn doing don down during each few for from further had hadn has hasn have haven having he her here hers herself him himself his how i if in into is isn it its itself let me more most mustn my myself no nor not of off on once only or other ought our ours ourselves out over own same shan she should shouldn so some such than that the their theirs them themselves then there these they this those through to too under until up very was wasn we were weren what when where which while who whom why with won would wouldn you your yours yourself yourselves
   will shall may might must able across also within without upon using use used uses etc via per new strong good great excellent proven solid deep hands hand on plus years year experience experiences work working works role position job candidate candidates applicant team teams company companies business opportunity opportunities looking seeking join joining help helping ensure ensuring drive driving build building develop developing developer development design designing maintain maintaining support supporting deliver delivering create creating manage managing lead leading collaborate collaborating partner partnering understand understanding knowledge skills skill ability abilities requirement requirements responsibility responsibilities qualification qualifications preferred required nice must have haves bonus benefits salary remote hybrid onsite office full time part contract permanent senior junior mid level lead principal staff
   you'll we're we'll our your their its it's don't we you they i'm as well including include includes such like other others many much most least best better
   comfortable familiarity familiar expertise expert tooling understanding running engineer engineers engineering modern review reviews reviewing environment environments culture passion passionate excited exciting impact meaningful world class cutting edge fast paced growth grow career hiring hire apply application process interview offer equal opportunity employer diversity inclusive'`
    .split(/\s+/)
    .filter(Boolean),
);

/**
 * Terms that are worth more when matched — an ATS/recruiter cares far more
 * about "Kubernetes" than about "stakeholder". Multi-word entries are matched
 * as phrases before unigram extraction runs.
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
 * Pull the terms an ATS would key on out of a job description.
 * Deterministic: phrase pass first (longest-first so "react native" wins over
 * "react"), then a unigram pass over what's left.
 */
export function extractKeywords(
  jd: string,
  limit = 40,
): { term: string; weight: number; count: number }[] {
  const norm = normalizeText(jd);
  const found = new Map<string, { weight: number; count: number }>();

  // Phrase pass — lexicon terms, longest first.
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
      found.set(phrase, {
        weight: isMultiWord ? 4 : 3,
        count,
      });
      // Blank it out so the unigram pass doesn't double-count its words.
      remaining = remaining.split(needle).join("  ");
    }
  }

  // Unigram / bigram pass over what the lexicon didn't claim.
  const tokens = remaining.split(" ").filter((t) => t.length > 2 && !STOPWORDS.has(t));
  const freq = new Map<string, number>();
  for (const token of tokens) {
    if (/^\d+$/.test(token)) continue;
    freq.set(token, (freq.get(token) ?? 0) + 1);
  }
  for (const [token, count] of freq) {
    if (count < 2 && token.length < 5) continue;
    if (found.has(token)) continue;
    found.set(token, { weight: 1, count });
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
