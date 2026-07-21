import type { Resume } from "./types";

/**
 * Seed data. Editable in the app (Base Resume tab) and persisted to
 * localStorage from then on — this is only the first-run default.
 */
export const BASE_RESUME: Resume = {
  name: "Muhammed Ijlan",
  title: "Senior Web Developer",
  contact: {
    email: "ijlan.dev@gmail.com",
    phone: "+971 567669737",
    location: "Dubai, UAE",
    links: [
      { label: "LinkedIn", url: "https://www.linkedin.com/in/ijlan" },
      { label: "Portfolio", url: "https://ijlan.dev" },
    ],
  },
  summary:
    "Senior Full Stack Developer with years of experience building production-grade web applications using React, Next.js, TypeScript, Node.js and modern cloud infrastructure. Specialized in scalable architecture, secure authentication, blockchain/Web3 development and high-performance deployments.",
  skills: [
    {
      label: "Languages",
      value: "JavaScript (ES6+), TypeScript, HTML5, CSS3, SQL",
    },
    {
      label: "Frontend",
      value:
        "React.js, Next.js (SSR, SSG), Redux, React Query, Material UI, Tailwind CSS, Vite, AntD",
    },
    {
      label: "Backend",
      value:
        "Node.js, Express.js, REST, GraphQL, JWT & 2FA Authentication, MVC & Clean Architecture",
    },
    {
      label: "Blockchain / Web3",
      value:
        "Ethereum, WebAssembly (WASM), WebAuthn (Biometric) Auth, MV3 Chrome Extensions",
    },
    { label: "Databases", value: "MongoDB, MySQL, PostgreSQL, Firebase" },
    {
      label: "Cloud / DevOps",
      value:
        "AWS (EC2, S3), Docker, CI/CD, Nginx, Cloudinary, Turbo & pnpm Monorepos",
    },
    {
      label: "Testing & Tools",
      value:
        "Vitest, WebdriverIO (E2E), Git, GitHub, Postman, Figma-to-Code, OpenAI & Claude APIs, AI-assisted development",
    },
  ],
  experience: [
    {
      role: "Senior Web Developer",
      company: "Token 13 Software LLC",
      dates: "Dec 2025 - Jun 2026",
      location: "Dubai, UAE",
      bullets: [
        "Architected a non-custodial multi-chain crypto wallet for Ethereum and Tron as a Manifest V3 Chrome extension using React, TypeScript, and Vite within a Turbo/pnpm monorepo",
        "Integrated a WebAssembly (WASM) cryptography SDK enabling BIP39 mnemonic generation, HD key derivation, AES-GCM encryption, and on-device transaction signing",
        "Implemented biometric authentication via WebAuthn PRF with background service-worker security model, session auto-lock, and Protection Encryption Key (PEK) to prevent unauthorized access",
        "Hardened authentication flows by eliminating plaintext password transmission and implementing rate-limited unlock mechanisms to strengthen security posture",
        "Delivered pixel-perfect company website implementation from Figma designs and established Vitest and WebdriverIO (E2E) testing frameworks for quality assurance",
      ],
    },
    {
      role: "Senior Software Developer",
      company: "Stackroots Technology Solutions",
      dates: "Sep 2022 - Oct 2025",
      location: "Calicut, India",
      bullets: [
        "Architected and maintained scalable full-stack applications serving thousands of users with high reliability.",
        "Improved API performance and database efficiency, reducing response times by up to 30%, and led frontend architecture with reusable component systems (+25% maintainability).",
        "Built SEO-optimized, high-performance web apps using SSR and modern rendering strategies, delivering production features ahead of deadlines.",
        "Mentored junior developers through code reviews, best practices and performance-optimization techniques.",
      ],
    },
  ],
  education: [
    {
      degree: "BCA, Bachelor of Computer Applications",
      institution: "Bharathiar University",
      dates: "Jan 2018 - Jan 2021",
      location: "Coimbatore, Tamilnadu, India",
    },
  ],
  projects: [],
  certifications: [],
};
