"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";

const DOC_WIDTH = 794; // A4 width at 96dpi
const PAGE_HEIGHT = 1123; // A4 height at 96dpi

/**
 * WYSIWYG shell around the resume document: keeps it at its true A4 pixel
 * width, scales it down to fit the available column, and draws the page
 * boundaries so you can see where a page break will land before you print.
 */
export default function DocPreview({
  children,
  showGuides = true,
}: {
  children: ReactNode;
  showGuides?: boolean;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const docRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [docHeight, setDocHeight] = useState(0);

  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const observer = new ResizeObserver(([entry]) => {
      const available = entry.contentRect.width;
      setScale(Math.min(1, available / DOC_WIDTH));
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  // Re-measure whenever the document content changes height.
  useEffect(() => {
    const doc = docRef.current;
    if (!doc) return;

    const measure = () => setDocHeight(doc.scrollHeight);
    measure();

    const observer = new ResizeObserver(measure);
    observer.observe(doc);
    return () => observer.disconnect();
  }, [children]);

  const pages = Math.max(1, Math.ceil(docHeight / PAGE_HEIGHT));

  return (
    <div className="flex flex-col gap-2">
      <div ref={containerRef} className="w-full overflow-hidden">
        <div
          className="doc-scaler"
          style={
            {
              "--doc-scale": scale,
              // A scaled element still reserves its unscaled height in flow,
              // so clamp the wrapper to avoid a large empty gap underneath.
              height: docHeight ? docHeight * scale : undefined,
            } as React.CSSProperties
          }
        >
          <div
            ref={docRef}
            className={`shadow-[0_1px_3px_rgba(15,23,42,0.1),0_8px_24px_rgba(15,23,42,0.08)] ring-1 ring-border ${
              showGuides ? "page-guides" : ""
            }`}
            style={{ width: DOC_WIDTH }}
          >
            {children}
          </div>
        </div>
      </div>
      <p className="text-center text-xs text-text-muted">
        {pages === 1 ? "1 page" : `${pages} pages`} · A4 · {Math.round(scale * 100)}%
      </p>
    </div>
  );
}
