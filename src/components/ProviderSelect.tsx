"use client";

import { ChevronDown } from "lucide-react";
import type { ProviderInfo } from "@/lib/types";

/**
 * A native <select> under the hood (keyboard + screen-reader support for free),
 * styled to match the app. `compact` is the inline variant used next to the
 * regenerate button.
 */
export default function ProviderSelect({
  id,
  providers,
  value,
  onChange,
  className = "",
  compact = false,
}: {
  id?: string;
  providers: ProviderInfo[];
  value: string;
  onChange: (id: string) => void;
  className?: string;
  compact?: boolean;
}) {
  const disabled = providers.length === 0;

  return (
    <div className={`relative ${className}`}>
      <select
        id={id}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        aria-label="AI model"
        className={`w-full appearance-none rounded-lg border border-border bg-surface pr-8 text-text outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:cursor-not-allowed disabled:opacity-50 ${
          // 16px on mobile keeps iOS from auto-zooming when the select is
          // focused; the compact desktop size returns at sm.
          compact
            ? "min-h-11 py-1.5 pl-2.5 text-base sm:min-h-0 sm:py-1.5 sm:text-xs"
            : "min-h-11 py-2 pl-3 text-base sm:min-h-0 sm:py-2 sm:text-sm"
        }`}
      >
        {disabled && <option>No AI key configured</option>}
        {providers.map((p) => (
          <option key={p.id} value={p.id}>
            {p.label} — {p.model}
            {p.free ? "" : " (paid)"}
          </option>
        ))}
      </select>
      <ChevronDown
        className={`pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-text-muted ${
          compact ? "h-3.5 w-3.5" : "h-4 w-4"
        }`}
        aria-hidden
      />
    </div>
  );
}
