import SiteHeader from "@/components/SiteHeader";
import { requireAdmin } from "@/lib/dal";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  // Redirects non-admins to "/" — this is the actual enforcement point.
  // (A visible "Admin" link elsewhere is a convenience, not a security
  // boundary; this check is what makes /admin* actually private.)
  const user = await requireAdmin();

  return (
    <>
      <SiteHeader user={user} />
      <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-6 lg:px-8">
        {children}
      </main>
    </>
  );
}
