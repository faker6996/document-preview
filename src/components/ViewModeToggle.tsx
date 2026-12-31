"use client";

import { Code2, Eye } from "lucide-react";
import { useDocumentPreviewConfig } from "../context";
import { cn } from "../lib/cn";

export type ViewMode = "rendered" | "source";

export function ViewModeToggle({ mode, onChange }: { mode: ViewMode; onChange: (mode: ViewMode) => void }) {
  const { t } = useDocumentPreviewConfig();
  const options = [
    { value: "rendered", label: t("renderedView"), Icon: Eye },
    { value: "source", label: t("sourceView"), Icon: Code2 },
  ] as const;
  return (
    <div className="inline-flex shrink-0 rounded-md border border-border bg-background p-0.5 text-xs">
      {options.map(({ value, label, Icon }) => (
        <button
          key={value}
          type="button"
          onClick={() => onChange(value)}
          aria-pressed={mode === value}
          aria-label={label}
          title={label}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-sm px-2.5 py-1 font-medium transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring",
            mode === value ? "bg-accent text-foreground" : "text-muted-foreground hover:text-foreground",
          )}
        >
          <Icon className="size-3.5" />
          <span className="hidden sm:inline">{label}</span>
        </button>
      ))}
    </div>
  );
}
