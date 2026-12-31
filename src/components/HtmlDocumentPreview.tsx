"use client";

import { useMemo, useState } from "react";
import { stripActiveContent } from "../lib/sanitize";
import { CodeDocumentPreview } from "./CodeDocumentPreview";
import { ContentShell } from "./ContentShell";
import { type ViewMode, ViewModeToggle } from "./ViewModeToggle";

const PAGE_CSS = `body{font-family:system-ui,-apple-system,sans-serif;margin:1.25rem;line-height:1.6;color:#111827;background:#ffffff;}img{max-width:100%;height:auto;}`;

/**
 * Renders HTML inside a strict empty-sandbox iframe (`sandbox=""`) after stripping active
 * content, with a toggle to inspect the syntax-highlighted HTML source.
 */
export function HtmlDocumentPreview({ text, title }: { text: string; title: string }) {
  const [mode, setMode] = useState<ViewMode>("rendered");
  const cleaned = useMemo(() => stripActiveContent(text), [text]);
  const rendered = mode === "rendered";

  return (
    <ContentShell
      key={mode}
      toolbarStart={<ViewModeToggle mode={mode} onChange={setMode} />}
      // The sandboxed page has its own document, which the viewer cannot search or zoom.
      searchable={!rendered}
      zoomable={!rendered}
      getPrintHtml={rendered ? () => `<style>${PAGE_CSS}</style>${cleaned}` : undefined}
      contentClassName={rendered ? undefined : "grid"}
      className={rendered ? "overflow-hidden [&>div]:h-full" : undefined}
    >
      {rendered ? (
        <iframe
          title={title}
          sandbox=""
          srcDoc={`<!doctype html><html><head><meta charset="utf-8"><style>${PAGE_CSS}</style></head><body>${cleaned}</body></html>`}
          className="block h-full w-full border-0 bg-white"
        />
      ) : (
        <CodeDocumentPreview value={text} extension="html" />
      )}
    </ContentShell>
  );
}
