# CV Tailor

Paste a job description, get a keyword-optimised copy of your CV, an ATS match
score, and a cover letter. No account, no credit system, no per-day cap — it
runs against your own Anthropic API key, so the only limit is your token spend.

## Setup

1. Get a key at <https://console.anthropic.com/settings/keys> (needs a few
   dollars of credit).
2. Paste it into `.env.local`:

   ```
   ANTHROPIC_API_KEY=sk-ant-...
   ```

3. `npm run dev` and open <http://localhost:3000>.

`.env.local` is gitignored. The key is only ever read server-side in the route
handler — it is never sent to the browser.

## How it works

| Piece | Where | Notes |
| --- | --- | --- |
| Base resume | `src/lib/baseResume.ts` | First-run seed. After that it lives in `localStorage` and is edited in-app. |
| ATS scorer | `src/lib/ats.ts` | Pure TypeScript, no model involved. Same resume + same JD always produces the same number. |
| Tailoring | `src/app/api/tailor/route.ts` | Claude Opus 4.8, adaptive thinking, structured JSON output. |
| Document template | `src/components/ResumeDocument.tsx` | Authored at 794 × 1123px — A4 at 96dpi — so the preview is the PDF. |
| Word export | `src/lib/docx.ts` | Single column, no tables or text boxes. |

### Why the score is computed locally

An LLM asked to grade its own output drifts: the same resume scores 71 one run
and 78 the next, and you can't tell whether an edit helped. `src/lib/ats.ts`
extracts weighted keywords from the posting and measures coverage, so the number
moves only when the resume does. That same keyword list is handed to the model
in the prompt, so the rewrite and the score aim at one target.

### Anti-fabrication

The system prompt forbids inventing employers, titles, dates, degrees, metrics,
or skills. Reordering, rephrasing, and re-emphasis are allowed; new facts are
not. If the posting wants something you don't have, it stays off the resume and
shows up in the **Changes** tab as a gap instead.

## Exports

- **PDF** — browser print with an A4 print stylesheet. Text stays selectable, so
  ATS parsers read it fine.
- **Word** — generated with `docx`. Deliberately plain: single column, standard
  headings, no tables.

Every saved version keeps its own resume, cover letter, score and job
description, so you can re-open and re-export any past tailoring.

## Cost

Roughly 6–10k input and 2–4k output tokens per run. The system prompt is cached,
so repeat runs are cheaper than the first.
