"use client";

import { ArrowRight, CircleCheck, CircleDashed, Plus, TriangleAlert } from "lucide-react";
import { prettifyKeyword } from "@/lib/ats";
import type { AtsScore } from "@/lib/types";

function band(score: number) {
  if (score >= 80) return { color: "#16a34a", label: "Strong match" }; // green-600
  if (score >= 60) return { color: "#d97706", label: "Decent match" }; // amber-600
  if (score >= 40) return { color: "#e11d48", label: "Weak match" }; // rose-600
  return { color: "#dc2626", label: "Poor match" }; // red-600
}

function Ring({ score }: { score: number }) {
  const radius = 46;
  const circumference = 2 * Math.PI * radius;
  const dash = (score / 100) * circumference;
  const { color } = band(score);

  return (
    <div className="relative h-28 w-28 shrink-0">
      <svg viewBox="0 0 110 110" className="h-full w-full -rotate-90">
        <circle cx="55" cy="55" r={radius} fill="none" strokeWidth="9" stroke="#e2e8f0" />
        <circle
          cx="55"
          cy="55"
          r={radius}
          fill="none"
          strokeWidth="9"
          strokeLinecap="round"
          strokeDasharray={`${dash} ${circumference}`}
          stroke={color}
          style={{ transition: "stroke-dasharray 400ms ease-out" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-2xl font-bold tabular-nums" style={{ color }}>
          {score}
        </span>
        <span className="text-[10px] font-medium uppercase tracking-wider text-text-muted">
          / 100
        </span>
      </div>
    </div>
  );
}

export default function ScorePanel({
  score,
  before,
  onAddSkill,
  addedSkills,
}: {
  score: AtsScore;
  /** Base-resume score for the same JD, so the improvement is visible. */
  before?: AtsScore;
  /** Add a genuinely-held skill to the base resume (the honest path to 100). */
  onAddSkill?: (keyword: string) => void;
  addedSkills?: string[];
}) {
  const added = new Set(addedSkills ?? []);
  const delta = before ? score.total - before.total : null;
  const { label } = band(score.total);

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-5">
        <Ring score={score.total} />
        <div className="space-y-1.5">
          <p className="text-base font-semibold text-text">{label}</p>
          {delta !== null && (
            <p className="flex items-center gap-1.5 text-sm text-text-muted">
              <span className="tabular-nums">Base {before!.total}</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden />
              <span className="tabular-nums font-semibold text-text">{score.total}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-xs font-semibold tabular-nums ${
                  delta >= 0
                    ? "bg-green-50 text-green-700"
                    : "bg-rose-50 text-rose-700"
                }`}
              >
                {delta >= 0 ? "+" : ""}
                {delta}
              </span>
            </p>
          )}
          <dl className="flex gap-5 pt-1">
            <div>
              <dt className="text-xs uppercase tracking-wider text-text-muted">Keywords</dt>
              <dd className="text-sm font-semibold tabular-nums text-text">
                {score.keywordScore}%
              </dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wider text-text-muted">Structure</dt>
              <dd className="text-sm font-semibold tabular-nums text-text">
                {score.structureScore}%
              </dd>
            </div>
          </dl>
        </div>
      </div>

      <section>
        <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-text-muted">
          <CircleCheck className="h-4 w-4 text-green-600" aria-hidden />
          Matched ({score.matched.length})
        </h4>
        <div className="flex flex-wrap gap-1.5">
          {score.matched.length === 0 ? (
            <p className="text-sm text-text-muted">Nothing matched yet.</p>
          ) : (
            score.matched.map((k) => (
              <span
                key={k}
                className="rounded-full bg-green-50 px-2.5 py-1 text-xs font-medium text-green-700 ring-1 ring-green-200"
              >
                {k}
              </span>
            ))
          )}
        </div>
      </section>

      <section>
        <h4 className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-text-muted">
          <CircleDashed className="h-4 w-4 text-slate-400" aria-hidden />
          Missing ({score.missing.length})
        </h4>
        <p className="mb-2 text-xs text-text-muted">
          In the posting but not your resume.{" "}
          {onAddSkill
            ? "Have one for real? Add it to your base resume, then regenerate."
            : "Add only the ones you can genuinely back up."}
        </p>
        <div className="flex flex-wrap gap-1.5">
          {score.missing.length === 0 ? (
            <p className="text-sm text-text-muted">Full coverage.</p>
          ) : (
            score.missing.map((k) => {
              const isAdded = added.has(k);
              const label = prettifyKeyword(k);
              if (!onAddSkill) {
                return (
                  <span
                    key={k}
                    className="rounded-full bg-surface-muted px-2.5 py-1 text-xs font-medium text-text-muted ring-1 ring-border"
                  >
                    {label}
                  </span>
                );
              }
              return (
                <button
                  key={k}
                  onClick={() => onAddSkill(k)}
                  disabled={isAdded}
                  title={isAdded ? "Added to base resume" : `Add "${label}" to your base resume`}
                  className={`group flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium ring-1 transition ${
                    isAdded
                      ? "bg-green-50 text-green-700 ring-green-200"
                      : "bg-surface-muted text-text-muted ring-border hover:bg-primary-soft hover:text-primary hover:ring-primary/30"
                  }`}
                >
                  {isAdded ? (
                    <CircleCheck className="h-3 w-3" aria-hidden />
                  ) : (
                    <Plus className="h-3 w-3" aria-hidden />
                  )}
                  {label}
                </button>
              );
            })
          )}
        </div>
      </section>

      {score.notes.length > 0 && (
        <section>
          <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-text-muted">
            <TriangleAlert className="h-4 w-4 text-amber-500" aria-hidden />
            Structure notes
          </h4>
          <ul className="space-y-1.5">
            {score.notes.map((note) => (
              <li key={note} className="flex gap-2 text-sm text-text-muted">
                <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-slate-300" />
                {note}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
