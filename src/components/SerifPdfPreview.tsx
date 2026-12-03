"use client";

import { useEffect, useState } from "react";
import type { Resume } from "@/lib/types";
import type { ResumeTemplate } from "@/lib/resumeTemplates";

export default function SerifPdfPreview({
  resume,
  template,
}: {
  resume: Resume;
  template: ResumeTemplate;
}) {
  const [result, setResult] = useState<{ resume: Resume; url?: string }>();
  useEffect(() => {
    let disposed = false;
    let url: string | undefined;
    import("@/lib/pdf")
      .then(({ serifPdf }) => serifPdf(resume, template))
      .then((blob) => {
        if (disposed) return;
        url = URL.createObjectURL(blob);
        setResult({ resume, url });
      })
      .catch(() => {
        if (!disposed) setResult({ resume });
      });
    return () => {
      disposed = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [resume, template]);
  if (result?.resume !== resume)
    return <p role="status">Fitting resume to A4…</p>;
  if (!result.url)
    return (
      <p role="alert">Unable to load the PDF preview. Please try again.</p>
    );
  return (
    <iframe
      id="serif-pdf-preview"
      title="LaTeX Serif PDF preview"
      src={result.url + "#toolbar=0&view=FitH"}
      className="aspect-[210/297] w-full rounded border border-border bg-white"
    />
  );
}
