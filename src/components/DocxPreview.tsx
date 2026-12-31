"use client";

import { useEffect, useRef, useState } from "react";
import { useDocumentPreviewConfig } from "../context";
import { normalizeOfficeSymbols } from "../lib/office-symbols";
import { openExternalLinksInNewTab, sanitizeElement } from "../lib/sanitize";
import { ContentShell } from "./ContentShell";
import { ViewerLoading } from "./ViewerLoading";
import { ViewerMessage } from "./ViewerMessage";

const PT_TO_PX = 96 / 72;

function readPageWidth(host: HTMLElement): number | null {
  const width = host.querySelector<HTMLElement>("section.docx-preview")?.style.width ?? "";
  const value = Number.parseFloat(width);
  return value > 0 ? value * (width.endsWith("pt") ? PT_TO_PX : 1) : null;
}

export function DocxPreview({ buffer, onRenderError }: { buffer: ArrayBuffer; onRenderError?: () => void }) {
  const { t } = useDocumentPreviewConfig();
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [pageWidth, setPageWidth] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    const host = hostRef.current;
    if (!host) return;
    void import("docx-preview")
      .then(async ({ renderAsync }) => {
        // Render outside the page, so nothing from the file is live before it is sanitized.
        const staging = document.implementation.createHTMLDocument("").createElement("div");
        await renderAsync(buffer, staging, undefined, {
          className: "docx-preview",
          inWrapper: true,
          breakPages: true,
          // Embedded HTML chunks would run in an iframe with the app's origin.
          renderAltChunks: false,
        });
        if (cancelled) return;
        sanitizeElement(staging);
        openExternalLinksInNewTab(staging);
        normalizeOfficeSymbols(staging);
        host.replaceChildren(...Array.from(staging.childNodes));
        setPageWidth(readPageWidth(host));
        setStatus("ready");
      })
      .catch(() => {
        if (cancelled) return;
        setStatus("error");
        onRenderError?.();
      });
    return () => {
      cancelled = true;
      host.replaceChildren();
    };
  }, [buffer, onRenderError]);

  if (status === "error") return <ViewerMessage message={t("renderFailed")} error />;
  return (
    <div className="relative h-full min-h-0">
      {status === "loading" ? <ViewerLoading kind="docx" /> : null}
      <ContentShell fitWidth={pageWidth} printMargin="0" className="bg-muted/60">
        <style>{DOCX_CSS}</style>
        <div ref={hostRef} className="docx-host w-fit min-w-full" />
      </ContentShell>
    </div>
  );
}

// docx-preview's own wrapper is a dark grey box; use the stage colour behind the pages instead.
const DOCX_CSS = `
.docx-host .docx-preview-wrapper { background: transparent; padding: 24px 16px 0; }
.docx-host .docx-preview-wrapper > section.docx-preview {
  margin-bottom: 24px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.18), 0 4px 16px rgba(0, 0, 0, 0.1);
}
`;
