"use client";

import { useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import CoverLetterDocument from "@/components/CoverLetterDocument";
import DocPreview from "@/components/DocPreview";
import ResumeDocument from "@/components/ResumeDocument";
import ScorePanel from "@/components/ScorePanel";
import type { TailoredVersion } from "@/lib/types";

type Tab = "resume" | "cover" | "score";

/** Read-only admin view of one tailoring run — no edit/regenerate affordances. */
export default function AdminVersionCard({ version }: { version: TailoredVersion }) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<Tab>("resume");

  return (
    <div className="rounded-xl border border-border bg-surface shadow-sm">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
      >
        <div className="flex min-w-0 items-center gap-3">
          {open ? (
            <ChevronDown className="h-4 w-4 shrink-0 text-text-muted" aria-hidden />
          ) : (
            <ChevronRight className="h-4 w-4 shrink-0 text-text-muted" aria-hidden />
          )}
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-text">
              {version.jobTitle}
              {version.company ? `, ${version.company}` : ""}
            </p>
            <p className="text-xs text-text-muted">
              {version.meta?.provider ?? "ai"}
              {version.meta?.model ? ` · ${version.meta.model}` : ""} ·{" "}
              {new Date(version.createdAt).toLocaleString()}
            </p>
          </div>
        </div>
        <span
          className={`shrink-0 rounded px-2 py-0.5 text-xs font-semibold tabular-nums ${
            version.score.total >= 80
              ? "bg-green-50 text-green-700"
              : version.score.total >= 60
                ? "bg-amber-50 text-amber-700"
                : "bg-rose-50 text-rose-700"
          }`}
        >
          {version.score.total}
        </span>
      </button>

      {open && (
        <div className="border-t border-border p-4">
          <div className="mb-4 flex gap-1 rounded-lg border border-border bg-surface-muted p-1">
            {(["resume", "cover", "score"] as Tab[]).map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`flex-1 rounded-md py-1.5 text-xs font-medium capitalize transition ${
                  tab === t ? "bg-surface shadow-sm text-primary" : "text-text-muted"
                }`}
              >
                {t === "cover" ? "Cover letter" : t === "score" ? "ATS score" : t}
              </button>
            ))}
          </div>

          {tab === "resume" && (
            <DocPreview showGuides={false}>
              <ResumeDocument resume={version.resume} />
            </DocPreview>
          )}
          {tab === "cover" && (
            <DocPreview showGuides={false}>
              <CoverLetterDocument resume={version.resume} coverLetter={version.coverLetter} />
            </DocPreview>
          )}
          {tab === "score" && (
            <div className="rounded-lg border border-border p-4">
              <ScorePanel score={version.score} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
