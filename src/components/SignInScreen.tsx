import { Gauge, Mail, Sparkles } from "lucide-react";
import { signIn } from "@/auth";

const FEATURES = [
  {
    icon: Sparkles,
    title: "Tailored to every posting",
    body: "Paste a job description and get your CV rewritten to match it — same facts, sharper framing, exact keyword wording.",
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
];

export default function SignInScreen() {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-12">
      <div className="w-full max-w-md space-y-8">
        <div className="text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-primary text-white">
            <Sparkles className="h-6 w-6" aria-hidden />
          </span>
          <h1 className="mt-4 text-2xl font-bold tracking-tight text-text">
            CV Tailor
          </h1>
          <p className="mt-1.5 text-sm text-text-muted">
            Unlimited ATS resume tailoring, on your own account.
          </p>
        </div>

        <div className="rounded-xl border border-border bg-surface p-6 shadow-sm">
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

        <ul className="space-y-4">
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
