"use client";

import { useEffect, useMemo, useState } from "react";
import CoverLetterDocument from "@/components/CoverLetterDocument";
import DocPreview from "@/components/DocPreview";
import ResumeDocument from "@/components/ResumeDocument";
import ScorePanel from "@/components/ScorePanel";
import { resumeToPlainText, scoreResume } from "@/lib/ats";
import { buildCoverLetterDocx, buildResumeDocx, downloadDocx } from "@/lib/docx";
import {
  loadBaseResume,
  loadVersions,
  saveBaseResume,
  saveVersions,
} from "@/lib/storage";
import type { Resume, TailoredVersion } from "@/lib/types";

type Tab = "resume" | "cover" | "score" | "changes";
type PrintTarget = "resume" | "cover";

function slugify(value: string) {
  return value.replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "") || "resume";
}

/**
 * Rendered client-only (see app/page.tsx), which is what makes it safe to read
 * localStorage straight from the state initialisers — there is no server pass
 * to disagree with.
 */
export default function TailorApp() {
  const [baseResume, setBaseResume] = useState<Resume>(loadBaseResume);
  const [versions, setVersions] = useState<TailoredVersion[]>(loadVersions);
  const [activeId, setActiveId] = useState<string | null>(null);

  const [jobDescription, setJobDescription] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [tab, setTab] = useState<Tab>("resume");
  const [printTarget, setPrintTarget] = useState<PrintTarget>("resume");
  const [pendingPrint, setPendingPrint] = useState<string | null>(null);

  const [editorOpen, setEditorOpen] = useState(false);
  const [editorText, setEditorText] = useState("");
  const [editorError, setEditorError] = useState<string | null>(null);

  const active = useMemo(
    () => versions.find((v) => v.id === activeId) ?? null,
    [versions, activeId],
  );

  const shownResume = active?.resume ?? baseResume;

  // Score the *base* resume against the same posting so the delta is honest.
  const baseScore = useMemo(() => {
    if (!active) return undefined;
    return scoreResume(baseResume, active.jobDescription);
  }, [active, baseResume]);

  async function handleGenerate() {
    if (!jobDescription.trim()) return;
    setLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/tailor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resume: baseResume, jobDescription }),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Request failed.");

      const version: TailoredVersion = {
        id: crypto.randomUUID(),
        jobTitle: data.jobTitle || "Untitled role",
        company: data.company || "",
        createdAt: new Date().toISOString(),
        jobDescription,
        resume: data.resume,
        coverLetter: data.coverLetter,
        // Scored locally with the same deterministic function the model was
        // briefed against — the number never depends on the model's opinion.
        score: scoreResume(data.resume, jobDescription),
        changeLog: data.changeLog ?? [],
      };

      const next = [version, ...versions];
      setVersions(next);
      saveVersions(next);
      setActiveId(version.id);
      setTab("resume");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  function deleteVersion(id: string) {
    const next = versions.filter((v) => v.id !== id);
    setVersions(next);
    saveVersions(next);
    if (activeId === id) setActiveId(null);
  }

  function startPrint(target: PrintTarget) {
    const label = active
      ? `${slugify(shownResume.name)}-${slugify(active.jobTitle)}`
      : slugify(shownResume.name);
    setPrintTarget(target);
    // Browsers name the saved PDF after document.title, so borrow it.
    setPendingPrint(`${label}-${target === "cover" ? "cover-letter" : "resume"}`);
  }

  // Let the print source re-render with the right document before firing.
  useEffect(() => {
    if (!pendingPrint) return;
    const previousTitle = document.title;
    document.title = pendingPrint;
    // setTimeout rather than rAF: rAF is throttled in a backgrounded tab, and
    // a print that silently never fires is worse than one frame of latency.
    const timer = window.setTimeout(() => {
      window.print();
      document.title = previousTitle;
      setPendingPrint(null);
    }, 50);
    return () => window.clearTimeout(timer);
  }, [pendingPrint]);

  function openEditor() {
    setEditorText(JSON.stringify(baseResume, null, 2));
    setEditorError(null);
    setEditorOpen(true);
  }

  function saveEditor() {
    try {
      const parsed = JSON.parse(editorText) as Resume;
      if (!parsed.name || !Array.isArray(parsed.experience)) {
        throw new Error("Missing required fields (name, experience).");
      }
      setBaseResume(parsed);
      saveBaseResume(parsed);
      setEditorOpen(false);
      setEditorError(null);
    } catch (err) {
      setEditorError(err instanceof Error ? err.message : "Invalid JSON.");
    }
  }

  const tabs: [Tab, string][] = [
    ["resume", "Resume"],
    ["cover", "Cover letter"],
    ["score", "ATS score"],
    ["changes", "Changes"],
  ];

  return (
    <>
      <main className="mx-auto w-full max-w-[1600px] flex-1 px-4 py-6 lg:px-8">
        <header className="mb-6 flex flex-wrap items-baseline justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">
              Tailor for{" "}
              <span className="bg-gradient-to-r from-violet-600 to-fuchsia-500 bg-clip-text text-transparent">
                Job
              </span>
            </h1>
            <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">
              Paste a job description and get a keyword-optimised copy of your
              resume with a deterministic ATS match score.
            </p>
          </div>
          <p className="rounded-full bg-neutral-100 px-3 py-1 text-xs text-neutral-600 dark:bg-neutral-900 dark:text-neutral-400">
            Unlimited · runs on your own Claude API key
          </p>
        </header>

        <div className="grid gap-6 lg:grid-cols-[420px_minmax(0,1fr)]">
          {/* ---------- Controls ---------- */}
          <div className="space-y-5">
            <section className="rounded-xl border border-neutral-200 p-4 dark:border-neutral-800">
              <label htmlFor="jd" className="text-sm font-semibold">
                Job Description
              </label>
              <textarea
                id="jd"
                value={jobDescription}
                onChange={(e) => setJobDescription(e.target.value)}
                placeholder="Paste the full job description from LinkedIn, Indeed, or any job portal…"
                className="mt-2 h-56 w-full resize-y rounded-lg border border-neutral-300 bg-transparent p-3 text-sm outline-none focus:border-violet-500 dark:border-neutral-700"
              />
              <p className="mt-2 text-xs text-neutral-500">
                Paste the complete posting. Exact keywords matter for ATS
                matching.
              </p>
              <button
                onClick={handleGenerate}
                disabled={loading || !jobDescription.trim()}
                className="mt-3 w-full rounded-lg bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white transition enabled:hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {loading ? "Tailoring…" : "Generate Tailored Resume"}
              </button>
              {error && (
                <p className="mt-3 rounded-lg bg-rose-50 p-3 text-sm text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">
                  {error}
                </p>
              )}
            </section>

            <section className="rounded-xl border border-neutral-200 p-4 dark:border-neutral-800">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold">Saved Tailored Versions</h2>
                <span className="text-xs text-neutral-500">{versions.length}</span>
              </div>
              <ul className="mt-3 space-y-1.5">
                <li>
                  <button
                    onClick={() => {
                      setActiveId(null);
                      setTab("resume");
                    }}
                    className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition ${
                      activeId === null
                        ? "bg-violet-50 text-violet-800 ring-1 ring-violet-200 dark:bg-violet-950/40 dark:text-violet-200 dark:ring-violet-900"
                        : "hover:bg-neutral-100 dark:hover:bg-neutral-900"
                    }`}
                  >
                    <span className="font-medium">Base Resume</span>
                    <span className="text-xs text-neutral-500">original</span>
                  </button>
                </li>
                {versions.map((version) => (
                  <li key={version.id} className="group flex items-center gap-1">
                    <button
                      onClick={() => setActiveId(version.id)}
                      className={`flex-1 rounded-lg px-3 py-2 text-left text-sm transition ${
                        activeId === version.id
                          ? "bg-violet-50 text-violet-800 ring-1 ring-violet-200 dark:bg-violet-950/40 dark:text-violet-200 dark:ring-violet-900"
                          : "hover:bg-neutral-100 dark:hover:bg-neutral-900"
                      }`}
                    >
                      <span className="block font-medium">
                        {version.jobTitle}
                        {version.company ? `, ${version.company}` : ""}
                      </span>
                      <span className="text-xs text-neutral-500">
                        Score {version.score.total}/100 ·{" "}
                        {new Date(version.createdAt).toLocaleDateString()}
                      </span>
                    </button>
                    <button
                      onClick={() => deleteVersion(version.id)}
                      aria-label={`Delete ${version.jobTitle}`}
                      className="rounded-lg px-2 py-2 text-xs text-neutral-400 opacity-0 transition hover:text-rose-600 focus:opacity-100 group-hover:opacity-100"
                    >
                      ✕
                    </button>
                  </li>
                ))}
                {versions.length === 0 && (
                  <li className="px-3 py-2 text-sm text-neutral-500">
                    No tailored versions yet.
                  </li>
                )}
              </ul>
            </section>

            <section className="rounded-xl border border-neutral-200 p-4 dark:border-neutral-800">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold">Base Resume</h2>
                <button
                  onClick={editorOpen ? () => setEditorOpen(false) : openEditor}
                  className="text-xs font-medium text-violet-600 hover:underline"
                >
                  {editorOpen ? "Cancel" : "Edit"}
                </button>
              </div>
              {editorOpen ? (
                <div className="mt-3 space-y-2">
                  <textarea
                    value={editorText}
                    onChange={(e) => setEditorText(e.target.value)}
                    spellCheck={false}
                    className="h-80 w-full resize-y rounded-lg border border-neutral-300 bg-transparent p-3 font-mono text-xs outline-none focus:border-violet-500 dark:border-neutral-700"
                  />
                  {editorError && (
                    <p className="text-xs text-rose-600">{editorError}</p>
                  )}
                  <button
                    onClick={saveEditor}
                    className="w-full rounded-lg bg-neutral-900 px-4 py-2 text-sm font-semibold text-white dark:bg-white dark:text-neutral-900"
                  >
                    Save base resume
                  </button>
                </div>
              ) : (
                <p className="mt-2 text-xs text-neutral-500">
                  {baseResume.name} · {baseResume.experience.length} roles ·{" "}
                  {baseResume.skills.length} skill groups. Stored in your
                  browser; only sent out as part of a tailor request.
                </p>
              )}
            </section>
          </div>

          {/* ---------- Preview ---------- */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex gap-1 rounded-lg bg-neutral-100 p-1 dark:bg-neutral-900">
                {tabs.map(([value, label]) => (
                  <button
                    key={value}
                    onClick={() => setTab(value)}
                    disabled={!active && value !== "resume"}
                    className={`rounded-md px-3 py-1.5 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-40 ${
                      tab === value
                        ? "bg-white shadow-sm dark:bg-neutral-800"
                        : "hover:text-violet-600"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => startPrint(tab === "cover" ? "cover" : "resume")}
                  className="rounded-lg border border-neutral-300 px-3 py-1.5 text-sm font-medium transition hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-900"
                >
                  Download PDF
                </button>
                <button
                  onClick={() =>
                    downloadDocx(
                      tab === "cover" && active
                        ? buildCoverLetterDocx(shownResume, active.coverLetter)
                        : buildResumeDocx(shownResume),
                      `${slugify(shownResume.name)}-${
                        tab === "cover" ? "cover-letter" : "resume"
                      }.docx`,
                    )
                  }
                  className="rounded-lg border border-neutral-300 px-3 py-1.5 text-sm font-medium transition hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-900"
                >
                  Download Word
                </button>
                <button
                  onClick={() =>
                    navigator.clipboard.writeText(
                      tab === "cover" && active
                        ? active.coverLetter
                        : resumeToPlainText(shownResume),
                    )
                  }
                  className="rounded-lg border border-neutral-300 px-3 py-1.5 text-sm font-medium transition hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-900"
                >
                  Copy text
                </button>
              </div>
            </div>

            {tab === "resume" && (
              <DocPreview>
                <ResumeDocument resume={shownResume} />
              </DocPreview>
            )}

            {tab === "cover" && active && (
              <DocPreview>
                <CoverLetterDocument
                  resume={shownResume}
                  coverLetter={active.coverLetter}
                />
              </DocPreview>
            )}

            {tab === "score" && active && (
              <div className="rounded-xl border border-neutral-200 p-5 dark:border-neutral-800">
                <ScorePanel score={active.score} before={baseScore} />
              </div>
            )}

            {tab === "changes" && active && (
              <div className="rounded-xl border border-neutral-200 p-5 dark:border-neutral-800">
                <h3 className="mb-3 text-sm font-semibold">
                  What changed vs your base resume
                </h3>
                {active.changeLog.length === 0 ? (
                  <p className="text-sm text-neutral-500">No changes reported.</p>
                ) : (
                  <ul className="list-disc space-y-2 pl-5 text-sm text-neutral-700 dark:text-neutral-300">
                    {active.changeLog.map((line, i) => (
                      <li key={i}>{line}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        </div>
      </main>

      {/*
        Off-screen print source, kept mounted so the browser has already laid it
        out when window.print() fires. The print stylesheet moves it to the page
        origin and hides everything else.
      */}
      <div className="print-area pointer-events-none fixed -left-[20000px] top-0">
        {printTarget === "cover" && active ? (
          <CoverLetterDocument
            resume={shownResume}
            coverLetter={active.coverLetter}
          />
        ) : (
          <ResumeDocument resume={shownResume} />
        )}
      </div>
    </>
  );
}
