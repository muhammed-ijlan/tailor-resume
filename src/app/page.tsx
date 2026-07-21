"use client";

import dynamic from "next/dynamic";

// The whole tool is client-only: the base resume and every tailored version
// live in localStorage, so there is nothing meaningful to render on the server
// and rendering it there would only cause a hydration mismatch.
const TailorApp = dynamic(() => import("@/components/TailorApp"), {
  ssr: false,
  loading: () => (
    <main className="flex flex-1 items-center justify-center text-sm text-neutral-500">
      Loading…
    </main>
  ),
});

export default function Page() {
  return <TailorApp />;
}
