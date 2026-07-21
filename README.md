# CV Tailor

Paste a job description, get a keyword-optimised copy of your CV, an ATS match
score, and a cover letter. No account, no credit system, no per-day cap — it
runs against your own Anthropic API key, so the only limit is your token spend.

## Setup

1. Get a **free** key at <https://aistudio.google.com/apikey> — Google account,
   no credit card, roughly 1,500 requests/day.
2. Paste it into `.env.local`:

   ```
   GEMINI_API_KEY=AIza...
   ```

3. `npm run dev` and open <http://localhost:3000>.

`.env.local` is gitignored. Keys are only ever read server-side in the route
handler — they are never sent to the browser.

### Choosing a provider

`src/app/api/tailor/route.ts` picks whichever key is present, Gemini first, so
you can't accidentally spend credits when a free key is available:

| Key set | Provider | Cost |
| --- | --- | --- |
| `GEMINI_API_KEY` | Gemini (`gemini-3.6-flash`) | Free |
| `ANTHROPIC_API_KEY` only | Claude (`claude-opus-4-8`) | ~₹12/run, sharper rewrites |

To force Claude while a Gemini key is present, comment out `GEMINI_API_KEY`.
Both providers share one prompt and one output schema (`src/lib/tailorPrompt.ts`),
so switching changes the writing quality, never the contract.

## How it works

| Piece | Where | Notes |
| --- | --- | --- |
| Base resume | `src/lib/baseResume.ts` | First-run seed. After that it lives in `localStorage` and is edited in-app. |
| ATS scorer | `src/lib/ats.ts` | Pure TypeScript, no model involved. Same resume + same JD always produces the same number. |
| Prompt + schema | `src/lib/tailorPrompt.ts` | Single source of truth, shared by every provider. |
| Providers | `src/lib/providers/` | Gemini (free) and Claude, same input and output types. |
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

Free on Gemini, within the daily request cap. On Claude it is roughly 6–10k
input and 2–4k output tokens per run — about ₹12 — with the system prompt cached
so repeat runs come in cheaper than the first.

One caveat worth knowing: free API tiers generally reserve the right to train on
your inputs, and your CV contains your phone number and email. If that matters
for a given application, use the paid Claude path for it.
