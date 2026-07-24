# Resumatic

Live at [tailor-resume-beta.vercel.app](https://tailor-resume-beta.vercel.app) —
built by [Muhammed Ijlan](https://ijlan.dev).

A multi-user product: users sign in with Google, tailor their resume to any job
description, and get a keyword-optimised resume, a real ATS score, and a cover
letter. Everyone's account, resume, and tailoring history live in a database
you (the admin) can see in full — not scattered across each visitor's browser.

## Setup

### 1. Database

Postgres via [Neon](https://neon.com) (free tier). On a fresh clone:

```bash
npm install          # also runs `prisma generate` via postinstall
```

Create a Neon project, then put both connection strings it gives you in
`.env.local` and `.env`:

```
DATABASE_URL=""   # pooled connection ("-pooler" in the hostname) — app queries
DIRECT_URL=""     # direct connection (no "-pooler") — used only for migrations
```

Then run:

```bash
npx prisma migrate dev --name init
```

`npm run db:studio` opens Prisma's own data browser if you want to inspect
rows directly. (Was SQLite originally — moved to Neon because Vercel's
serverless functions have no persistent local disk, so a SQLite file can't
survive as the real production database.)

### 2. Google sign-in (required)

1. [Google Cloud Console → Credentials](https://console.cloud.google.com/apis/credentials)
   → **Create Credentials → OAuth client ID → Web application**.
2. Add this **exact** redirect URI (swap the port if you run on a different one):
   ```
   http://localhost:3000/api/auth/callback/google
   ```
3. Copy the client ID and secret into `.env.local`:
   ```
   AUTH_GOOGLE_ID=...
   AUTH_GOOGLE_SECRET=...
   ```

`AUTH_SECRET` is already generated for you in `.env.local`. Deploying to a real
domain needs its own redirect URI added in the same Google Cloud screen.

### 3. Make yourself admin

Put your own Google account's email in `.env.local`:

```
ADMIN_EMAILS=you@gmail.com
```

Comma-separate for more than one. The first time that email signs in, it's
auto-promoted to `ADMIN` — no manual database edit required. Admins can also
promote/demote other users from the `/admin` panel afterwards.

### 4. An AI key (at least one, free)

| Provider | Get a key | Notes |
| --- | --- | --- |
| Google Gemini | <https://aistudio.google.com/apikey> | ~1,500 requests/day |
| Groq | <https://console.groq.com/keys> | very fast |
| Cerebras | <https://cloud.cerebras.ai> | fastest |
| OpenRouter | <https://openrouter.ai/keys> | rotating free models |

```
GEMINI_API_KEY=AIza...
# GROQ_API_KEY=gsk_...
# CEREBRAS_API_KEY=csk-...
# OPENROUTER_API_KEY=sk-or-...
# ANTHROPIC_API_KEY=sk-ant-...   # paid, sharpest rewrites
```

Then `npm run dev` and open <http://localhost:3000>.

All secrets stay in `.env.local` (gitignored) and are only ever read
server-side — none of this reaches the browser.

### Providers and the picker

Because AI output varies, users pick the model in the UI and can **Regenerate**
the same posting on a different one to compare scores. Only backends with a key
set appear in the picker. Every provider shares one prompt and output schema
(`src/lib/tailorPrompt.ts`), so switching changes writing quality, never the
contract. When no provider is chosen, the server auto-selects the first free
one with a key, so it never spends money by accident.

### Building your base resume

A new sign-up's resume starts blank — the onboarding path is **Import**, not a
raw JSON editor. From the "Base resume" panel:

- **Upload a file** — PDF or Word (.docx), up to 8MB. Text is extracted
  server-side (`unpdf` for PDF, `mammoth` for DOCX — both pure JS, no native
  binaries) and handed to the AI to structure into the resume schema.
- **Paste text** — works with anything, no file needed.

Either way, the result **prefills the JSON editor for review** — nothing is
saved until the user clicks Save. The extraction prompt (`src/lib/resumeParsePrompt.ts`)
is deliberately separate from the tailoring prompt: it's told to copy wording
close to verbatim and never add the `**bold**` markup that tailoring uses to
highlight matched keywords — that's a tailoring signal, not something that
belongs in a permanent base resume. Old binary `.doc` files and scanned-image
PDFs (no real text layer) are rejected with a message telling the user what to
do instead, rather than silently parsing garbage.

## Accounts, storage, and admin

| Piece | Where | Notes |
| --- | --- | --- |
| Auth | `src/auth.ts`, Auth.js v5 | Google only; database sessions (real, revocable rows, not opaque JWTs). |
| Data access | `src/lib/dal.ts` | The one place session/role checks happen — routes and pages call `requireUser()`/`requireAdmin()`/`currentUser()`, never `auth()` directly. |
| Storage | `prisma/schema.prisma` | `User`, `BaseResume` (one per user), `TailoredVersion` (many per user) — everything the admin panel reads. |
| Admin panel | `/admin` | Every user, their role, activity counts; drill into `/admin/users/[id]` for their full resume + every tailored version, read-only. |

New sign-ups get a **blank** resume seeded only with their Google name/email —
not a template CV — since this is now a shared product, not a single person's
tool.

### Why the score is computed locally

An LLM asked to grade its own output drifts: the same resume scores 71 one run
and 78 the next, and you can't tell whether an edit helped. `src/lib/ats.ts`
extracts weighted keywords from the posting and measures coverage, computed
once server-side per tailoring run and stored alongside it — the number the
user sees and the number in the admin panel are always the same value.

### Anti-fabrication

The system prompt forbids inventing employers, titles, dates, degrees, metrics,
or skills. Reordering, rephrasing, and re-emphasis are allowed; new facts are
not. If a posting wants something the user doesn't have, it stays off the
resume and shows up in the **Changes** tab as a gap instead. The one honest way
to raise the score is the user clicking a missing skill they genuinely have —
that edits their own real resume, it isn't the model inventing anything.

## Exports

- **PDF** — browser print with an A4 print stylesheet, fit-to-one-page (a tall
  CV is auto-shrunk so it never spills onto a second sheet). Text stays
  selectable, so ATS parsers read it fine.
- **Word** — generated with `docx`. Deliberately plain: single column, standard
  headings, no tables.

Every saved version keeps its own resume, cover letter, score, and job
description in the database, so a user (or the admin) can re-open and
re-export any past tailoring.

## Cost

Free to use, unlimited, no subscription — that's a deliberate choice by the
site owner right now, not a permanent guarantee baked into the product. The AI
keys are configured once by the owner and shared across every user, so the
real constraint is each provider's free-tier limit (Gemini, Groq, Cerebras,
OpenRouter), not anything metered per account. If usage ever outgrows that, a
cap or paid tier is a config change away, not a rebuild — nothing about the
architecture assumes unlimited is permanent. On Claude it's roughly 6–10k input
and 2–4k output tokens per run — about ₹12 — with the system prompt cached so
repeat runs come in cheaper than the first.

One caveat worth knowing: free API tiers generally reserve the right to train
on inputs, and a CV contains real personal details. Use the paid Claude path
for anything where that matters.

## Deploying

Already deployed on Vercel, database on Neon (see above). To redeploy
elsewhere: set every env var from `.env.local` in the new host's dashboard —
they're gitignored and never travel with the repo — and add that host's
callback URL as a second authorized redirect URI in the same Google Cloud
OAuth client (`/api/auth/callback/google` on the new domain). Auth.js
auto-trusts the host on Vercel; set `AUTH_TRUST_HOST=true` explicitly if
running behind a different reverse proxy.
