"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

/**
 * Flips a user's role via the admin API and refreshes the server-rendered
 * table in place (`router.refresh()` re-runs the page's data fetch without a
 * full reload) rather than mutating local state that would drift from the DB.
 */
export default function RoleToggle({
  userId,
  role,
  isSelf,
}: {
  userId: string;
  role: "USER" | "ADMIN";
  isSelf: boolean;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function toggle() {
    const next = role === "ADMIN" ? "USER" : "ADMIN";
    setPending(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/users/${userId}/role`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: next }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to update role.");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update role.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col items-start gap-1">
      <button
        onClick={toggle}
        disabled={pending || isSelf}
        title={isSelf ? "You can't change your own role" : undefined}
        className={`rounded-full px-2.5 py-1 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${
          role === "ADMIN"
            ? "bg-primary-soft text-primary ring-1 ring-primary/20"
            : "bg-surface-muted text-text-muted ring-1 ring-border"
        }`}
      >
        {pending ? "Saving…" : role}
      </button>
      {error && <span className="text-[11px] text-rose-600">{error}</span>}
    </div>
  );
}
