"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Copy,
  FileDown,
  FileText,
  Gauge,
  ListChecks,
  Mail,
  Pencil,
  Printer,
  RefreshCw,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import CoverLetterDocument from "@/components/CoverLetterDocument";
import { resumeTemplates, type ResumeTemplate } from "@/lib/resumeTemplates";
import DocPreview from "@/components/DocPreview";
import ProviderSelect from "@/components/ProviderSelect";
import ResumeDocument from "@/components/ResumeDocument";
import ScorePanel from "@/components/ScorePanel";
import { prettifyKeyword, resumeToPlainText, scoreResume } from "@/lib/ats";
import { buildCoverLetterDocx, buildResumeDocx, downloadDocx } from "@/lib/docx";
import type { ProviderInfo, Resume, TailoredVersion } from "@/lib/types";

type Tab = "resume" | "cover" | "score" | "changes";
type PrintTarget = "resume" | "cover";

function slugify(value: string) {
  return value.replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "") || "resume";
}

/**
 * Data is server-owned now: `initialResume`/`initialVersions` come from
 * page.tsx (a Server Component that already resolved the signed-in user's
 * rows via Prisma). This component only mirrors that data in state for a
 * responsive UI and pushes every change back through the API routes — there
 * is no client-only source of truth left to fall out of sync with the DB.
 */
export default function TailorApp({
  initialResume,
  initialVersions,
}: {
  initialResume: Resume;
  initialVersions: TailoredVersion[];
}) {
  const [template, setTemplate] = useState<ResumeTemplate>(resumeTemplates[0]);
  const [baseResume, setBaseResume] = useState<Resume>(initialResume);
  const [versions, setVersions] = useState<TailoredVersion[]>(initialVersions);
  const [activeId, setActiveId] = useState<string | null>(null);

  const [jobDescription, setJobDescription] = useState("");
  const [loading, setLoading] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [providers, setProviders] = useState<ProviderInfo[]>([]);
  const [selectedProvider, setSelectedProvider] = useState<string>("");

  const [tab, setTab] = useState<Tab>("resume");
  const [printTarget, setPrintTarget] = useState<PrintTarget>("resume");
  const [pendingPrint, setPendingPrint] = useState<string | null>(null);

  const [editorOpen, setEditorOpen] = useState(false);
  const [editorText, setEditorText] = useState("");
  const [editorError, setEditorError] = useState<string | null>(null);
  const [savingResume, setSavingResume] = useState(false);

  // Import-a-resume-file panel — the primary onboarding path. A successful
  // parse doesn't save directly; it prefills the JSON editor so the user
  // reviews the AI's extraction before it becomes their real base resume.
  const [importOpen, setImportOpen] = useState(false);
  const [importMode, setImportMode] = useState<"file" | "paste">("file");
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importText, setImportText] = useState("");
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);

  // Skills the user asserted they have (added from the missing list this session).
  const [addedSkills, setAddedSkills] = useState<string[]>([]);

  // On phones the preview sits below the controls, so bring it into view after
  // a result appears (or a saved version is opened) — otherwise a tap looks
  // like it did nothing.
  const previewRef = useRef<HTMLDivElement>(null);
  function revealPreviewOnMobile() {
    if (typeof window === "undefined" || window.innerWidth >= 1024) return;
    requestAnimationFrame(() =>
      previewRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }),
    );
  }

  // Ask the server which backends have keys, so the picker only offers ones
  // that will actually run.
  useEffect(() => {
    fetch("/api/tailor")
      .then((r) => r.json())
      .then((data: { providers: ProviderInfo[]; default: string | null }) => {
        setProviders(data.providers ?? []);
        if (data.default) setSelectedProvider(data.default);
      })
      .catch(() => setProviders([]));
  }, []);

  const active = useMemo(
    () => versions.find((v) => v.id === activeId) ?? null,
    [versions, activeId],
  );

  const shownResume = active?.resume ?? baseResume;

  const availableProviders = providers.filter((p) => p.available);

  /** Shared by Generate and Regenerate — one code path, two entry points. */
  async function runTailor(jd: string, providerId: string, mode: "new" | "regen") {
    if (!jd.trim()) return;
    if (mode === "regen") setRegenerating(true);
    else setLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/tailor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jobDescription: jd,
          provider: providerId || undefined,
        }),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Request failed.");

      // The route already persisted this and scored it server-side — it's
      // the same object the admin panel will read, not a client reconstruction.
      const version = data as TailoredVersion;

      setVersions((prev) => [version, ...prev]);
      setActiveId(version.id);
      setTab("resume");
      revealPreviewOnMobile();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
      setRegenerating(false);
    }
  }

  // Coalesce rapid "add skill" clicks into a single request: each click computes
  // its own merged resume off the previous one (via the functional setState
  // below), and only the LAST scheduled save actually fires — so a burst of
  // clicks can never have an earlier, incomplete save land after a later one.
  const saveTimer = useRef<number | null>(null);
  function scheduleResumeSave(resume: Resume) {
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    setSavingResume(true);
    saveTimer.current = window.setTimeout(async () => {
      try {
        await fetch("/api/resume", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ resume }),
        });
      } finally {
        setSavingResume(false);
      }
    }, 400);
  }

  /**
   * The honest path to a higher score: the user asserts they genuinely have a
   * skill the posting wants, and it goes into their real base resume. The AI is
   * still forbidden from inventing skills — but the user editing their own CV is
   * not fabrication. After adding, they regenerate to pick the skill up.
   */
  function addSkillToBase(keyword: string) {
    const display = prettifyKeyword(keyword);
    setBaseResume((prev) => {
      const next: Resume = structuredClone(prev);
      let group = next.skills.find((g) => /additional|other/i.test(g.label));
      if (!group) {
        group = { label: "Additional Skills", value: "" };
        next.skills.push(group);
      }
      const existing = group.value
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      if (!existing.some((s) => s.toLowerCase() === display.toLowerCase())) {
        group.value = [...existing, display].join(", ");
      }
      scheduleResumeSave(next);
      return next;
    });
    setAddedSkills((prev) => (prev.includes(keyword) ? prev : [...prev, keyword]));
  }

  async function deleteVersion(id: string) {
    // Optimistic — the delete either succeeds or the row genuinely wasn't
    // theirs (see the route's ownership-scoped deleteMany); either way there's
    // nothing useful to roll back to on failure.
    setVersions((prev) => prev.filter((v) => v.id !== id));
    if (activeId === id) setActiveId(null);
    await fetch(`/api/versions/${id}`, { method: "DELETE" }).catch(() => {});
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

    // Fit-to-one-page: measure the off-screen print source and, if it's taller
    // than an A4 page, set a zoom factor that shrinks it just enough to fit —
    // so the exported PDF is always a single page, whatever the JD.
    const A4_PX = 1122; // A4 height at 96dpi
    const SAFETY = 6; // leave a hair so a sub-pixel rounding can't spill
    const root = document.querySelector<HTMLElement>(".print-area .resume-print-root");
    let zoom = 1;
    if (root) {
      const height = root.getBoundingClientRect().height;
      if (height > A4_PX - SAFETY) {
        // Floor the shrink so it never becomes unreadable; a CV that can't fit
        // even at 0.6 genuinely has too much content for one page.
        zoom = Math.max(0.6, (A4_PX - SAFETY) / height);
      }
    }
    document.documentElement.style.setProperty("--print-zoom", String(zoom));

    // setTimeout rather than rAF: rAF is throttled in a backgrounded tab, and a
    // print that silently never fires is worse than one frame of latency.
    const timer = window.setTimeout(() => {
      window.print();
      document.title = previousTitle;
      document.documentElement.style.removeProperty("--print-zoom");
      setPendingPrint(null);
    }, 50);
    return () => window.clearTimeout(timer);
  }, [pendingPrint]);

  function openEditor() {
    setImportOpen(false);
    setEditorText(JSON.stringify(baseResume, null, 2));
    setEditorError(null);
    setEditorOpen(true);
  }

  function openImport() {
    setEditorOpen(false);
    setImportError(null);
    setImportOpen(true);
  }

  /**
   * Parses the uploaded file (or pasted text) into a Resume via the AI, then
   * hands the result to the SAME review step as manual editing — it prefills
   * the JSON editor rather than saving directly, so a bad extraction is
   * something the user catches before it becomes their real base resume.
   */
  async function runImport() {
    setImportError(null);

    if (importMode === "file" && !importFile) {
      setImportError("Choose a file first.");
      return;
    }
    if (importMode === "paste" && !importText.trim()) {
      setImportError("Paste your resume text first.");
      return;
    }

    setImporting(true);
    try {
      const form = new FormData();
      if (importMode === "file" && importFile) form.append("file", importFile);
      if (importMode === "paste") form.append("text", importText);
      if (selectedProvider) form.append("provider", selectedProvider);

      const response = await fetch("/api/resume/parse", {
        method: "POST",
        body: form,
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Couldn't parse that resume.");

      setEditorText(JSON.stringify(data.resume, null, 2));
      setEditorError(null);
      setEditorOpen(true);
      setImportOpen(false);
      setImportFile(null);
      setImportText("");
    } catch (err) {
      setImportError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setImporting(false);
    }
  }

  async function saveEditor() {
    let parsed: Resume;
    try {
      parsed = JSON.parse(editorText) as Resume;
      if (!parsed.name || !Array.isArray(parsed.experience)) {
        throw new Error("Missing required fields (name, experience).");
      }
    } catch (err) {
      setEditorError(err instanceof Error ? err.message : "Invalid JSON.");
      return;
    }

    setEditorError(null);
    try {
      const response = await fetch("/api/resume", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resume: parsed }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Save failed.");
      setBaseResume(data.resume as Resume);
      setEditorOpen(false);
    } catch (err) {
      setEditorError(err instanceof Error ? err.message : "Save failed.");
    }
  }

  const tabs: { id: Tab; label: string; icon: typeof FileText }[] = [
    { id: "resume", label: "Resume", icon: FileText },
    { id: "cover", label: "Cover letter", icon: Mail },
    { id: "score", label: "ATS score", icon: Gauge },
    { id: "changes", label: "Changes", icon: ListChecks },
  ];

  const selectedLabel =
    availableProviders.find((p) => p.id === selectedProvider)?.label ?? "AI";

  // Score the *current* base resume against the active posting, purely for the
  // "Base X → Y" comparison in the ATS tab. Not persisted — the version's own
  // stored score (computed server-side at generation time) is the source of
  // truth; this is just a live reference point that updates as the base
  // resume changes (e.g. after adding a skill).
  const baseScore = useMemo(() => {
    if (!active) return undefined;
    return scoreResume(baseResume, active.jobDescription);
  }, [active, baseResume]);

  return (
    <>
      <main className="mx-auto w-full max-w-[1600px] flex-1 px-4 py-6 lg:px-8">
        <div className="grid gap-6 lg:grid-cols-[400px_minmax(0,1fr)]">
          {/* ---------- Controls ---------- */}
          <div className="space-y-4">
            <section className="rounded-xl border border-border bg-surface p-4 shadow-sm">
              <h2 className="text-sm font-semibold text-text">Tailor to a job</h2>
              <p className="mt-0.5 text-xs text-text-muted">
                Paste the posting; the exact keywords are what ATS filters on.
              </p>

              <label
                htmlFor="provider"
                className="mt-4 block text-xs font-medium text-text-muted"
              >
                AI model
              </label>
              <ProviderSelect
                id="provider"
                providers={availableProviders}
                value={selectedProvider}
                onChange={setSelectedProvider}
                className="mt-1.5"
              />

              <label
                htmlFor="jd"
                className="mt-4 block text-xs font-medium text-text-muted"
              >
                Job description
              </label>
              <textarea
                id="jd"
                value={jobDescription}
                onChange={(e) => setJobDescription(e.target.value)}
                placeholder="Paste the full job description from LinkedIn, Indeed, or any job portal…"
                className="mt-1.5 h-52 w-full resize-y rounded-lg border border-border bg-surface p-3 text-base text-text outline-none transition placeholder:text-slate-400 focus:border-primary focus:ring-2 focus:ring-primary/20 sm:text-sm"
              />

              <button
                onClick={() => runTailor(jobDescription, selectedProvider, "new")}
                disabled={loading || !jobDescription.trim() || availableProviders.length === 0}
                className="mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-3 text-sm font-semibold text-white shadow-sm transition enabled:hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-40 sm:py-2.5"
              >
                {loading ? (
                  <>
                    <RefreshCw className="h-4 w-4 animate-spin" aria-hidden />
                    Tailoring…
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" aria-hidden />
                    Generate tailored resume
                  </>
                )}
              </button>

              {availableProviders.length === 0 && (
                <p className="mt-3 rounded-lg bg-amber-50 p-3 text-xs text-amber-800 ring-1 ring-amber-200">
                  No AI key configured for this app yet. Ask the site owner to
                  add one — Gemini, Groq, or OpenRouter all have free tiers.
                </p>
              )}
              {error && (
                <p className="mt-3 rounded-lg bg-rose-50 p-3 text-sm text-rose-700 ring-1 ring-rose-200">
                  {error}
                </p>
              )}
            </section>

            <section className="rounded-xl border border-border bg-surface p-4 shadow-sm">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-text">Saved versions</h2>
                <span className="rounded-full bg-surface-muted px-2 py-0.5 text-xs text-text-muted">
                  {versions.length}
                </span>
              </div>
              <ul className="mt-3 space-y-1">
                <li>
                  <button
                    onClick={() => {
                      setActiveId(null);
                      setTab("resume");
                    }}
                    className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition ${
                      activeId === null
                        ? "bg-primary-soft text-primary ring-1 ring-primary/20"
                        : "text-text hover:bg-surface-muted"
                    }`}
                  >
                    <span className="font-medium">Base resume</span>
                    <span className="text-xs text-text-muted">original</span>
                  </button>
                </li>
                {versions.map((version) => (
                  <li key={version.id} className="group flex items-center gap-1">
                    <button
                      onClick={() => {
                        setActiveId(version.id);
                        revealPreviewOnMobile();
                      }}
                      className={`min-w-0 flex-1 rounded-lg px-3 py-2 text-left text-sm transition ${
                        activeId === version.id
                          ? "bg-primary-soft text-primary ring-1 ring-primary/20"
                          : "text-text hover:bg-surface-muted"
                      }`}
                    >
                      <span className="block truncate font-medium">
                        {version.jobTitle}
                        {version.company ? `, ${version.company}` : ""}
                      </span>
                      <span className="mt-0.5 flex items-center gap-1.5 text-xs text-text-muted">
                        <span
                          className={`inline-flex items-center rounded px-1.5 py-0.5 font-semibold tabular-nums ${
                            version.score.total >= 80
                              ? "bg-green-50 text-green-700"
                              : version.score.total >= 60
                                ? "bg-amber-50 text-amber-700"
                                : "bg-rose-50 text-rose-700"
                          }`}
                        >
                          {version.score.total}
                        </span>
                        <span className="truncate">
                          {version.meta?.provider ?? "ai"} ·{" "}
                          {new Date(version.createdAt).toLocaleDateString()}
                        </span>
                      </span>
                    </button>
                    <button
                      onClick={() => deleteVersion(version.id)}
                      aria-label={`Delete ${version.jobTitle}`}
                      // Touch has no hover, so the button stays visible on mobile
                      // and only becomes hover-reveal from sm up.
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 focus:opacity-100 sm:h-9 sm:w-9 sm:opacity-0 sm:group-hover:opacity-100"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden />
                    </button>
                  </li>
                ))}
                {versions.length === 0 && (
                  <li className="px-3 py-6 text-center text-sm text-text-muted">
                    No tailored versions yet.
                  </li>
                )}
              </ul>
            </section>

            <section className="rounded-xl border border-border bg-surface p-4 shadow-sm">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-text">Base resume</h2>
                <div className="flex items-center gap-3">
                  <button
                    onClick={importOpen ? () => setImportOpen(false) : openImport}
                    className="flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                  >
                    <Upload className="h-3.5 w-3.5" aria-hidden />
                    {importOpen ? "Cancel" : "Import"}
                  </button>
                  <button
                    onClick={editorOpen ? () => setEditorOpen(false) : openEditor}
                    className="flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden />
                    {editorOpen ? "Cancel" : "Edit"}
                  </button>
                </div>
              </div>

              {importOpen ? (
                <div className="mt-3 space-y-3">
                  <div className="flex gap-1 rounded-lg bg-surface-muted p-1">
                    <button
                      onClick={() => setImportMode("file")}
                      className={`flex-1 rounded-md py-1.5 text-xs font-medium transition ${
                        importMode === "file"
                          ? "bg-surface text-primary shadow-sm"
                          : "text-text-muted"
                      }`}
                    >
                      Upload file
                    </button>
                    <button
                      onClick={() => setImportMode("paste")}
                      className={`flex-1 rounded-md py-1.5 text-xs font-medium transition ${
                        importMode === "paste"
                          ? "bg-surface text-primary shadow-sm"
                          : "text-text-muted"
                      }`}
                    >
                      Paste text
                    </button>
                  </div>

                  {importMode === "file" ? (
                    <div>
                      <input
                        type="file"
                        accept=".pdf,.docx,.txt,.md"
                        onChange={(e) => setImportFile(e.target.files?.[0] ?? null)}
                        className="block w-full text-xs text-text-muted file:mr-3 file:min-h-11 file:cursor-pointer file:rounded-lg file:border-0 file:bg-primary-soft file:px-3 file:py-2 file:text-xs file:font-semibold file:text-primary hover:file:bg-primary/20"
                      />
                      <p className="mt-1.5 text-[11px] text-text-muted">
                        PDF or Word (.docx), up to 8MB.
                      </p>
                    </div>
                  ) : (
                    <textarea
                      value={importText}
                      onChange={(e) => setImportText(e.target.value)}
                      placeholder="Paste your resume text here…"
                      className="h-40 w-full resize-y rounded-lg border border-border bg-surface-muted p-3 text-base text-text outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20 sm:text-xs"
                    />
                  )}

                  {importError && <p className="text-xs text-rose-600">{importError}</p>}

                  <button
                    onClick={runImport}
                    disabled={importing}
                    className="flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white transition enabled:hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-40 sm:py-2"
                  >
                    {importing ? (
                      <>
                        <RefreshCw className="h-4 w-4 animate-spin" aria-hidden />
                        Reading your resume…
                      </>
                    ) : (
                      "Parse & review"
                    )}
                  </button>
                  <p className="text-[11px] text-text-muted">
                    This fills in the editor below for you to review — nothing is
                    saved until you click Save.
                  </p>
                </div>
              ) : editorOpen ? (
                <div className="mt-3 space-y-2">
                  <textarea
                    value={editorText}
                    onChange={(e) => setEditorText(e.target.value)}
                    spellCheck={false}
                    className="h-80 w-full resize-y rounded-lg border border-border bg-surface-muted p-3 font-mono text-base text-text outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20 sm:text-xs"
                  />
                  {editorError && (
                    <p className="text-xs text-rose-600">{editorError}</p>
                  )}
                  <button
                    onClick={saveEditor}
                    className="min-h-11 w-full rounded-lg bg-text px-4 py-2.5 text-sm font-semibold text-white transition hover:opacity-90 sm:py-2"
                  >
                    Save base resume
                  </button>
                </div>
              ) : baseResume.experience.length === 0 && baseResume.skills.length === 0 ? (
                <div className="mt-3 rounded-lg border border-dashed border-border-strong p-4 text-center">
                  <p className="text-xs text-text-muted">
                    Your resume is empty. Upload your CV and we&apos;ll fill this in
                    for you.
                  </p>
                  <button
                    onClick={openImport}
                    className="mt-3 inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-primary px-4 text-sm font-semibold text-white transition hover:bg-primary-hover sm:min-h-0 sm:py-2"
                  >
                    <Upload className="h-4 w-4" aria-hidden />
                    Import resume
                  </button>
                  <p className="mt-2 text-[11px] text-text-muted">
                    or click <span className="font-medium text-text">Edit</span>{" "}
                    above to write it by hand
                  </p>
                </div>
              ) : (
                <p className="mt-1.5 text-xs text-text-muted">
                  {baseResume.name} · {baseResume.experience.length} roles ·{" "}
                  {baseResume.skills.length} skill groups. Saved to your account
                  {savingResume ? " · saving…" : "."}
                </p>
              )}
            </section>
          </div>

          {/* ---------- Preview ---------- */}
          <div ref={previewRef} className="scroll-mt-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-1 gap-1 rounded-lg border border-border bg-surface p-1 shadow-sm sm:flex-none">
                {tabs.map(({ id, label, icon: Icon }) => (
                  <button
                    key={id}
                    onClick={() => setTab(id)}
                    disabled={!active && id !== "resume"}
                    aria-label={label}
                    className={`flex flex-1 items-center justify-center gap-1.5 rounded-md py-2.5 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-40 sm:flex-none sm:justify-start sm:px-3 sm:py-1.5 ${
                      tab === id
                        ? "bg-primary-soft text-primary"
                        : "text-text-muted hover:text-text"
                    }`}
                  >
                    <Icon className="h-4 w-4" aria-hidden />
                    <span className="hidden sm:inline">{label}</span>
                  </button>
                ))}
              </div>

              <div className="flex gap-2">
                <button
                  onClick={() => startPrint(tab === "cover" ? "cover" : "resume")}
                  className="flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-sm font-medium text-text shadow-sm transition hover:bg-surface-muted sm:min-h-0 sm:min-w-0 sm:justify-start sm:py-1.5"
                >
                  <Printer className="h-4 w-4" aria-hidden />
                  <span className="hidden sm:inline">PDF</span>
                </button>
                <button
                  onClick={() =>
                    downloadDocx(
                      tab === "cover" && active
                        ? buildCoverLetterDocx(shownResume, active.coverLetter)
                        : buildResumeDocx(shownResume, template),
                      `${slugify(shownResume.name)}-${
                        tab === "cover" ? "cover-letter" : "resume"
                      }.docx`,
                    )
                  }
                  className="flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-sm font-medium text-text shadow-sm transition hover:bg-surface-muted sm:min-h-0 sm:min-w-0 sm:justify-start sm:py-1.5"
                >
                  <FileDown className="h-4 w-4" aria-hidden />
                  <span className="hidden sm:inline">Word</span>
                </button>
                <button
                  onClick={() =>
                    navigator.clipboard.writeText(
                      tab === "cover" && active
                        ? active.coverLetter
                        : resumeToPlainText(shownResume),
                    )
                  }
                  className="flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-sm font-medium text-text shadow-sm transition hover:bg-surface-muted sm:min-h-0 sm:min-w-0 sm:justify-start sm:py-1.5"
                >
                  <Copy className="h-4 w-4" aria-hidden />
                  <span className="hidden sm:inline">Copy</span>
                </button>
              </div>
            </div>

            {/* Provenance + regenerate — the answer to "AI isn't perfect": re-run
                the same posting on a different model and compare the scores. */}
            {active && (
              <div className="flex flex-col gap-3 rounded-xl border border-border bg-surface px-4 py-3 shadow-sm sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs text-text-muted">
                  Generated by{" "}
                  <span className="font-medium text-text">
                    {active.meta?.provider ?? "ai"}
                  </span>
                  {active.meta?.model ? (
                    <span className="font-mono"> · {active.meta.model}</span>
                  ) : null}
                </p>
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <ProviderSelect
                    providers={availableProviders}
                    value={selectedProvider}
                    onChange={setSelectedProvider}
                    compact
                    className="sm:w-auto"
                  />
                  <button
                    onClick={() =>
                      runTailor(active.jobDescription, selectedProvider, "regen")
                    }
                    disabled={regenerating || availableProviders.length === 0}
                    className="flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-primary/30 bg-primary-soft px-3 text-sm font-medium text-primary transition hover:bg-primary/10 disabled:cursor-not-allowed disabled:opacity-40 sm:min-h-0 sm:py-1.5"
                  >
                    <RefreshCw
                      className={`h-4 w-4 ${regenerating ? "animate-spin" : ""}`}
                      aria-hidden
                    />
                    {regenerating ? "Working…" : `Regenerate with ${selectedLabel}`}
                  </button>
                </div>
              </div>
            )}

            {tab === "resume" && (
              <label className="flex items-center gap-3 text-sm font-medium">
                Resume template
                <select className="rounded-md border border-border bg-surface px-3 py-2"
                  value={template.name}
                  onChange={(event) => setTemplate(resumeTemplates.find(option => option.name === event.target.value) ?? resumeTemplates[0])}>
                  {resumeTemplates.map(option => <option key={option.name}>{option.name}</option>)}
                </select>
              </label>
            )}
            {tab === "resume" && (
              <DocPreview>
                <ResumeDocument template={template} resume={shownResume} />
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
              <div className="space-y-3 rounded-xl border border-border bg-surface p-5 shadow-sm">
                <ScorePanel
                  score={active.score}
                  before={baseScore}
                  onAddSkill={addSkillToBase}
                  addedSkills={addedSkills}
                />
                {addedSkills.length > 0 && (
                  <div className="flex flex-col gap-2 rounded-lg bg-primary-soft px-3 py-2.5 text-sm text-primary ring-1 ring-primary/20 sm:flex-row sm:items-center sm:justify-between">
                    <span>
                      Added {addedSkills.length} skill
                      {addedSkills.length > 1 ? "s" : ""} to your base resume.
                      Regenerate to apply.
                    </span>
                    <button
                      onClick={() =>
                        runTailor(active.jobDescription, selectedProvider, "regen")
                      }
                      disabled={regenerating}
                      className="flex min-h-11 items-center justify-center gap-1.5 rounded-lg bg-primary px-3 text-sm font-semibold text-white transition hover:bg-primary-hover disabled:opacity-40 sm:min-h-0 sm:py-1.5"
                    >
                      <RefreshCw
                        className={`h-4 w-4 ${regenerating ? "animate-spin" : ""}`}
                        aria-hidden
                      />
                      Regenerate
                    </button>
                  </div>
                )}
              </div>
            )}

            {tab === "changes" && active && (
              <div className="rounded-xl border border-border bg-surface p-5 shadow-sm">
                <h3 className="mb-3 text-sm font-semibold text-text">
                  What changed vs your base resume
                </h3>
                {active.changeLog.length === 0 ? (
                  <p className="text-sm text-text-muted">No changes reported.</p>
                ) : (
                  <ul className="space-y-2">
                    {active.changeLog.map((line, i) => (
                      <li key={i} className="flex gap-2.5 text-sm text-text">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                        {line}
                      </li>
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
          <ResumeDocument template={template} resume={shownResume} />
        )}
      </div>
    </>
  );
}
