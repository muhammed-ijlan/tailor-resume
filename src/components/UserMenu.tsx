import Link from "next/link";
import { LayoutDashboard, LogOut } from "lucide-react";
import { signOut } from "@/auth";

export default function UserMenu({
  user,
}: {
  user: { name?: string | null; email?: string | null; image?: string | null; role: string };
}) {
  return (
    <div className="flex items-center gap-2">
      {user.role === "ADMIN" && (
        <Link
          href="/admin"
          className="flex min-h-11 items-center gap-1.5 rounded-lg border border-border px-3 text-sm font-medium text-text transition hover:bg-surface-muted sm:min-h-0 sm:py-1.5"
        >
          <LayoutDashboard className="h-4 w-4" aria-hidden />
          <span className="hidden sm:inline">Admin</span>
        </Link>
      )}

      <div className="flex items-center gap-2 rounded-lg border border-border bg-surface py-1 pr-1 pl-2">
        {user.image ? (
          // Plain <img>, not next/image: Google's avatar host would need
          // allow-listing via images.remotePatterns for a 24px icon that
          // gains nothing from Next's optimization pipeline.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={user.image}
            alt=""
            width={24}
            height={24}
            className="rounded-full"
            referrerPolicy="no-referrer"
          />
        ) : (
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary-soft text-xs font-semibold text-primary">
            {(user.name ?? user.email ?? "?").charAt(0).toUpperCase()}
          </span>
        )}
        <span className="hidden max-w-32 truncate text-sm text-text sm:inline">
          {user.name ?? user.email}
        </span>
        <form
          action={async () => {
            "use server";
            await signOut({ redirectTo: "/" });
          }}
        >
          <button
            type="submit"
            aria-label="Sign out"
            title="Sign out"
            className="flex h-9 w-9 items-center justify-center rounded-md text-text-muted transition hover:bg-surface-muted hover:text-text"
          >
            <LogOut className="h-4 w-4" aria-hidden />
          </button>
        </form>
      </div>
    </div>
  );
}
