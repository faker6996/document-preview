"use client";

import { AlertCircle, Check, Copy } from "lucide-react";
import { useDocumentPreviewConfig } from "../context";
import { useTemporaryStatus } from "../hooks/useTemporaryStatus";
import { IconButton } from "./IconButton";

export function CopyButton({ text, className }: { text: string; className?: string }) {
  const { t } = useDocumentPreviewConfig();
  const [status, showStatus] = useTemporaryStatus<"copied" | "failed">();
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      showStatus("copied");
    } catch {
      showStatus("failed");
    }
  };
  const label = status === "copied" ? t("copied") : status === "failed" ? t("copyFailed") : t("copyContent");
  return (
    <>
      <span className="sr-only" aria-live="polite">
        {status ? label : ""}
      </span>
      <IconButton label={label} className={className} onClick={() => void copy()}>
        {status === "copied" ? (
          <Check className="size-4 text-[var(--color-success,#16a34a)]" />
        ) : status === "failed" ? (
          <AlertCircle className="size-4 text-destructive" />
        ) : (
          <Copy className="size-4" />
        )}
      </IconButton>
    </>
  );
}
