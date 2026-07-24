import { Sparkles } from "lucide-react";
import UserMenu from "@/components/UserMenu";
import { BRAND } from "@/lib/brand";

/**
 * A Server Component, so it can render UserMenu's server-action sign-out form
 * directly. TailorApp (a Client Component) can't import a Server Component
 * like UserMenu itself — hence this lives as a sibling in page.tsx rather than
 * inside TailorApp, where the header used to be.
 */
export default function SiteHeader({
  user,
}: {
  user: { name?: string | null; email?: string | null; image?: string | null; role: string };
}) {
  return (
    <header className="sticky top-0 z-20 border-b border-border bg-surface/85 backdrop-blur">
      <div className="mx-auto flex w-full max-w-[1600px] items-center justify-between gap-3 px-4 py-3 lg:px-8">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-white">
            <Sparkles className="h-4 w-4" aria-hidden />
          </span>
          <div className="leading-tight">
            <p className="text-sm font-semibold text-text">{BRAND.name}</p>
            <p className="text-xs text-text-muted">{BRAND.tagline}</p>
          </div>
        </div>
        <UserMenu user={user} />
      </div>
    </header>
  );
}
