"use client";

import type { AtsScore } from "@/lib/types";

function bandColor(score: number) {
  if (score >= 80) return "text-emerald-600";
  if (score >= 60) return "text-amber-600";
  return "text-rose-600";
}

function bandLabel(score: number) {
  if (score >= 80) return "Strong match";
  if (score >= 60) return "Decent match";
  if (score >= 40) return "Weak match";
  return "Poor match";
}

function Ring({ score }: { score: number }) {
  const radius = 46;
  const circumference = 2 * Math.PI * radius;
  const dash = (score / 100) * circumference;

  return (
    <div className="relative h-28 w-28 shrink-0">
      <svg viewBox="0 0 110 110" className="h-full w-full -rotate-90">
        <circle
          cx="55"
          cy="55"
          r={radius}
          fill="none"
          strokeWidth="9"
          className="stroke-neutral-200 dark:stroke-neutral-800"
        />
        <circle
          cx="55"
          cy="55"
          r={radius}
          fill="none"
          strokeWidth="9"
          strokeLinecap="round"
          strokeDasharray={`${dash} ${circumference}`}
          className={bandColor(score)}
          stroke="currentColor"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className={`text-2xl font-bold tabular-nums ${bandColor(score)}`}>
          {score}
        </span>
        <span className="text-[10px] uppercase tracking-wider text-neutral-500">
          / 100
        </span>
      </div>
    </div>
  );
}

export default function ScorePanel({
  score,
  before,
}: {
  score: AtsScore;
  /** Base-resume score for the same JD, so the delta is visible. */
  before?: AtsScore;
}) {
  const delta = before ? score.total - before.total : null;

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-5">
        <Ring score={score.total} />
        <div className="space-y-1">
          <p className="text-sm font-semibold">{bandLabel(score.total)}</p>
          {delta !== null && (
            <p className="text-sm text-neutral-600 dark:text-neutral-400">
              Base resume scored{" "}
              <span className="font-semibold tabular-nums">{before!.total}</span>{" "}
              {delta >= 0 ? (
                <span className="font-semibold text-emerald-600">
                  ({delta >= 0 ? "+" : ""}
                  {delta})
                </span>
              ) : (
                <span className="font-semibold text-rose-600">({delta})</span>
              )}
            </p>
          )}
          <dl className="flex gap-4 pt-1 text-xs text-neutral-500">
            <div>
              <dt className="uppercase tracking-wider">Keywords</dt>
              <dd className="text-sm font-semibold tabular-nums text-neutral-800 dark:text-neutral-200">
                {score.keywordScore}%
              </dd>
            </div>
            <div>
              <dt className="uppercase tracking-wider">Structure</dt>
              <dd className="text-sm font-semibold tabular-nums text-neutral-800 dark:text-neutral-200">
                {score.structureScore}%
              </dd>
            </div>
          </dl>
        </div>
      </div>

      <div>
        <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-neutral-500">
          Matched ({score.matched.length})
        </h4>
        <div className="flex flex-wrap gap-1.5">
          {score.matched.length === 0 && (
            <p className="text-sm text-neutral-500">Nothing matched yet.</p>
          )}
          {score.matched.map((k) => (
            <span
              key={k}
              className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:ring-emerald-900"
            >
              {k}
            </span>
          ))}
        </div>
      </div>

      <div>
        <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-neutral-500">
          Missing ({score.missing.length})
        </h4>
        <p className="mb-2 text-xs text-neutral-500">
          These appear in the posting but not in your resume. Only add the ones
          you can genuinely back up.
        </p>
        <div className="flex flex-wrap gap-1.5">
          {score.missing.length === 0 && (
            <p className="text-sm text-neutral-500">Full coverage.</p>
          )}
          {score.missing.map((k) => (
            <span
              key={k}
              className="rounded-full bg-neutral-100 px-2.5 py-1 text-xs text-neutral-600 ring-1 ring-neutral-200 dark:bg-neutral-900 dark:text-neutral-400 dark:ring-neutral-800"
            >
              {k}
            </span>
          ))}
        </div>
      </div>

      {score.notes.length > 0 && (
        <div>
          <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-neutral-500">
            Structure notes
          </h4>
          <ul className="list-disc space-y-1 pl-5 text-sm text-neutral-600 dark:text-neutral-400">
            {score.notes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
