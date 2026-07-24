import { Gauge, Mail, Sparkles, Wand2 } from "lucide-react";
import { signIn } from "@/auth";
import DocPreview from "@/components/DocPreview";
import ResumeDocument from "@/components/ResumeDocument";
import { BRAND } from "@/lib/brand";
import type { Resume } from "@/lib/types";

const FEATURES = [
  {
    icon: Sparkles,
    title: "Tailored to every posting",
    body: "Paste a job description and get your resume rewritten to match it — same facts, sharper framing, exact keyword wording.",
  },
  {
    icon: Gauge,
    title: "A real ATS score",
    body: "Computed by code, not a model's opinion — the same resume and posting always score the same, so you can tell an edit actually helped.",
  },
  {
    icon: Mail,
    title: "Cover letter included",
    body: "Drafted from the same facts as your resume, addressed to the real company when the posting names one.",
  },
  {
    icon: Wand2,
    title: "Free and unlimited, for now",
    body: "No subscription, no card, no per-day cap — tailor as many resumes as you like. Switch between AI models in one click if one's ever slow or overloaded.",
  },
];

// Example output for the hero visual — invented, not a real person's resume.
// Compact on purpose: it just needs to read as a credible, well-formatted
// single-page ATS resume at a glance, not tell a whole career story.
const EXAMPLE_RESUME: Resume = {
  name: "Jordan Avery",
  title: "Senior Frontend Engineer",
  contact: {
    email: "jordan.avery@email.com",
    phone: "+1 555-010-2938",
    location: "Austin, TX",
    links: [{ label: "LinkedIn", url: "https://linkedin.com/in/example" }],
  },
  summary:
    "Senior frontend engineer with 6 years building **React** and **TypeScript** products at scale, focused on **performance** and **accessibility**.",
  skills: [
    { label: "Frontend", value: "React, Next.js, TypeScript, Vite, Tailwind CSS" },
    { label: "Testing", value: "Vitest, Playwright, Testing Library" },
  ],
  experience: [
    {
      role: "Senior Frontend Engineer",
      company: "Northwind Labs",
      dates: "2022 - Present",
      location: "Austin, TX",
      bullets: [
        "Led migration to **Next.js App Router**, cutting median load time by 38%",
        "Built a component library adopted across 6 product teams",
      ],
    },
    {
      role: "Frontend Engineer",
      company: "Halcyon Software",
      dates: "2019 - 2022",
      location: "Remote",
      bullets: ["Shipped a real-time dashboard serving 40k daily active users"],
    },
  ],
  education: [
    {
      degree: "B.S. Computer Science",
      institution: "University of Texas",
      dates: "2015 - 2019",
      location: "Austin, TX",
    },
  ],
  projects: [],
  certifications: [],
};

export default function LandingPage() {
  return (
    <main className="flex-1">
      <div className="mx-auto grid w-full max-w-6xl gap-12 px-4 py-16 lg:grid-cols-[1.1fr_1fr] lg:items-center lg:gap-16 lg:px-8 lg:py-24">
        {/* ---------- Copy + CTA ---------- */}
        <div>
          <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-lg font-bold text-white">
            {BRAND.monogram}
          </span>
          <h1 className="mt-5 text-4xl font-bold tracking-tight text-text sm:text-5xl">
            {BRAND.name}
          </h1>
          <p className="mt-3 text-lg text-text-muted">{BRAND.description}</p>

          <div className="mt-8 max-w-sm rounded-xl border border-border bg-surface p-6 shadow-sm">
            <form
              action={async () => {
                "use server";
                await signIn("google", { redirectTo: "/" });
              }}
            >
              <button
                type="submit"
                className="flex min-h-11 w-full items-center justify-center gap-2.5 rounded-lg border border-border-strong bg-surface px-4 py-2.5 text-sm font-semibold text-text shadow-sm transition hover:bg-surface-muted"
              >
                <GoogleMark />
                Continue with Google
              </button>
            </form>
            <p className="mt-3 text-center text-xs text-text-muted">
              We only use your name, email, and photo to identify your account.
            </p>
          </div>

          <ul className="mt-10 space-y-5">
            {FEATURES.map(({ icon: Icon, title, body }) => (
              <li key={title} className="flex gap-3">
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
                  <Icon className="h-4 w-4" aria-hidden />
                </span>
                <div>
                  <p className="text-sm font-semibold text-text">{title}</p>
                  <p className="text-sm text-text-muted">{body}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        {/* ---------- Visual proof: a real, rendered example output ---------- */}
        <div className="hidden lg:block">
          <div className="mx-auto max-w-md -rotate-1">
            <DocPreview showGuides={false}>
              <ResumeDocument resume={EXAMPLE_RESUME} />
            </DocPreview>
          </div>
        </div>
      </div>

      <footer className="border-t border-border py-8">
        <div className="mx-auto flex w-full max-w-6xl flex-col items-center gap-2 px-4 text-center text-xs text-text-muted lg:px-8">
          <p>
            Built by{" "}
            <a
              href={BRAND.authorPortfolio}
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-text hover:underline"
            >
              {BRAND.authorName}
            </a>
          </p>
          <p>
            <a
              href={BRAND.authorGithub}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:underline"
            >
              GitHub
            </a>{" "}
            ·{" "}
            <a
              href={BRAND.authorPortfolio}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:underline"
            >
              Portfolio
            </a>
          </p>
        </div>
      </footer>
    </main>
  );
}

/** Official Google "G" mark, inline so the button needs no external asset. */
function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" className="h-4 w-4" aria-hidden>
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.9-2.26 5.36-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  );
}
