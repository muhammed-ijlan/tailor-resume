import Link from "next/link";
import { ArrowRight, Users } from "lucide-react";
import RoleToggle from "@/components/admin/RoleToggle";
import { getSession } from "@/lib/dal";
import { listAllUsers } from "@/lib/db/admin.server";

export default async function AdminPage() {
  const [session, users] = await Promise.all([getSession(), listAllUsers()]);
  const currentUserId = session?.user.id;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-xl font-bold text-text">
          <Users className="h-5 w-5 text-primary" aria-hidden />
          Users
        </h1>
        <p className="mt-1 text-sm text-text-muted">
          {users.length} account{users.length === 1 ? "" : "s"} · every tailored
          resume and cover letter is visible here, not just localStorage on
          someone&apos;s device.
        </p>
      </div>

      <div className="overflow-x-auto rounded-xl border border-border bg-surface shadow-sm">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-border text-xs text-text-muted">
              <th className="px-4 py-3 font-medium">User</th>
              <th className="px-4 py-3 font-medium">Role</th>
              <th className="px-4 py-3 font-medium">Tailored CVs</th>
              <th className="px-4 py-3 font-medium">Last activity</th>
              <th className="px-4 py-3 font-medium">Joined</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id} className="border-b border-border last:border-0">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2.5">
                    {u.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={u.image}
                        alt=""
                        width={28}
                        height={28}
                        className="rounded-full"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary-soft text-xs font-semibold text-primary">
                        {(u.name ?? u.email ?? "?").charAt(0).toUpperCase()}
                      </span>
                    )}
                    <div className="min-w-0">
                      <p className="truncate font-medium text-text">
                        {u.name ?? "Unnamed"}
                      </p>
                      <p className="truncate text-xs text-text-muted">{u.email}</p>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3">
                  <RoleToggle userId={u.id} role={u.role} isSelf={u.id === currentUserId} />
                </td>
                <td className="px-4 py-3 tabular-nums text-text">{u.versionCount}</td>
                <td className="px-4 py-3 text-text-muted">
                  {u.lastActivityAt
                    ? new Date(u.lastActivityAt).toLocaleDateString()
                    : "—"}
                </td>
                <td className="px-4 py-3 text-text-muted">
                  {new Date(u.createdAt).toLocaleDateString()}
                </td>
                <td className="px-4 py-3 text-right">
                  <Link
                    href={`/admin/users/${u.id}`}
                    className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                  >
                    View <ArrowRight className="h-3 w-3" aria-hidden />
                  </Link>
                </td>
              </tr>
            ))}
            {users.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-sm text-text-muted">
                  No users yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
