"use client";

import { forwardRef } from "react";
import { Search } from "lucide-react";
import { useDocumentPreviewConfig } from "../context";

export function FilterInput({ value, onChange, label }: { value: string; onChange: (value: string) => void; label: string }) {
  return (
    <div className="relative w-full max-w-60">
      <Search className="pointer-events-none absolute top-1/2 left-2 size-3.5 -translate-y-1/2 text-muted-foreground" />
      <input
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={label}
        aria-label={label}
        className="h-7 w-full rounded-md border border-border bg-background pr-2 pl-7 text-xs text-foreground outline-hidden placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
      />
    </div>
  );
}

/** Loads the next step when scrolled into view (ref) or clicked. */
export const ShowMore = forwardRef<HTMLDivElement, { onClick: () => void }>(function ShowMore({ onClick }, ref) {
  const { t } = useDocumentPreviewConfig();
  return (
    <div ref={ref} data-print-hidden="" className="sticky left-0 flex justify-center p-3">
      <button
        type="button"
        onClick={onClick}
        className="h-8 rounded-md border border-border px-3 text-xs font-medium text-foreground transition-colors hover:bg-accent focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
      >
        {t("showMore")}
      </button>
    </div>
  );
});
