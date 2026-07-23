import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, FileText } from "lucide-react";
import AdminVersionCard from "@/components/admin/AdminVersionCard";
import DocPreview from "@/components/DocPreview";
import ResumeDocument from "@/components/ResumeDocument";
import { getUserDetail } from "@/lib/db/admin.server";

export default async function AdminUserDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const detail = await getUserDetail(id);
  if (!detail) notFound();

  return (
    <div className="space-y-6">
      <Link
        href="/admin"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-text-muted hover:text-text"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden />
        All users
      </Link>

      <div className="flex items-center gap-4 rounded-xl border border-border bg-surface p-5 shadow-sm">
        {detail.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={detail.image}
            alt=""
            width={56}
            height={56}
            className="rounded-full"
            referrerPolicy="no-referrer"
          />
        ) : (
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-primary-soft text-lg font-semibold text-primary">
            {(detail.name ?? detail.email ?? "?").charAt(0).toUpperCase()}
          </span>
        )}
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-lg font-bold text-text">{detail.name ?? "Unnamed"}</h1>
            <span
              className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                detail.role === "ADMIN"
                  ? "bg-primary-soft text-primary"
                  : "bg-surface-muted text-text-muted"
              }`}
            >
              {detail.role}
            </span>
          </div>
          <p className="text-sm text-text-muted">{detail.email}</p>
          <p className="mt-0.5 text-xs text-text-muted">
            Joined {new Date(detail.createdAt).toLocaleDateString()} ·{" "}
            {detail.versions.length} tailored version
            {detail.versions.length === 1 ? "" : "s"}
          </p>
        </div>
      </div>

      <section>
        <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-text">
          <FileText className="h-4 w-4 text-primary" aria-hidden />
          Base resume
        </h2>
        {detail.resume && (detail.resume.experience.length > 0 || detail.resume.skills.length > 0) ? (
          <DocPreview showGuides={false}>
            <ResumeDocument resume={detail.resume} />
          </DocPreview>
        ) : (
          <p className="rounded-xl border border-border bg-surface p-5 text-sm text-text-muted shadow-sm">
            This user hasn&apos;t filled in their resume yet.
          </p>
        )}
      </section>

      <section>
        <h2 className="mb-3 text-sm font-semibold text-text">
          Tailored versions ({detail.versions.length})
        </h2>
        {detail.versions.length === 0 ? (
          <p className="rounded-xl border border-border bg-surface p-5 text-sm text-text-muted shadow-sm">
            No tailoring runs yet.
          </p>
        ) : (
          <div className="space-y-3">
            {detail.versions.map((v) => (
              <AdminVersionCard key={v.id} version={v} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
