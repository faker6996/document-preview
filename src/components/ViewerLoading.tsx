"use client";

import { useDocumentPreviewConfig } from "../context";
import type { DocumentViewerKind } from "../lib/document-kind";

const TABLE_KINDS = new Set<DocumentViewerKind>(["xlsx", "csv", "archive"]);
const PAGE_KINDS = new Set<DocumentViewerKind>(["pdf", "docx"]);
const LINE_WIDTHS = ["72%", "94%", "88%", "61%", "0", "90%", "83%", "96%", "47%", "0", "78%", "91%", "55%"];

function SkeletonShape({ kind }: { kind?: DocumentViewerKind }) {
  if (kind && TABLE_KINDS.has(kind)) {
    return (
      <div className="flex w-full flex-col gap-px overflow-hidden p-4">
        {Array.from({ length: 14 }, (_, row) => (
          <div key={row} className="flex shrink-0 gap-px">
            {Array.from({ length: 6 }, (_, column) => (
              <div key={column} className="h-8 flex-1 bg-muted" />
            ))}
          </div>
        ))}
      </div>
    );
  }
  if (kind === "pptx") {
    return (
      <div className="flex h-full w-full items-center justify-center p-8">
        <div className="aspect-video max-h-full w-full max-w-4xl rounded-md bg-muted" />
      </div>
    );
  }
  const page = kind && PAGE_KINDS.has(kind);
  return (
    <div className={page ? "mx-auto mt-6 h-full w-full max-w-2xl rounded-t-md bg-muted/50 px-10 py-12" : "w-full p-6"}>
      {LINE_WIDTHS.map((width, index) => (
        <div key={index} className="mb-3 h-3 rounded-sm bg-muted" style={{ width }} />
      ))}
    </div>
  );
}

/** Placeholder shaped like the document, with the progress announced to assistive technology. */
export function ViewerLoading({ kind, percent = null }: { kind?: DocumentViewerKind; percent?: number | null }) {
  const { t } = useDocumentPreviewConfig();
  return (
    <div className="absolute inset-0 z-10 overflow-hidden bg-card">
      <div className="udp-skeleton flex h-full w-full" aria-hidden="true">
        <SkeletonShape kind={kind} />
      </div>
      <div className="absolute inset-x-0 bottom-6 flex justify-center px-4">
        <div
          role="status"
          className="relative overflow-hidden rounded-full border border-border bg-card px-4 py-1.5 text-xs text-muted-foreground tabular-nums shadow-sm"
        >
          {percent === null ? t("loading") : t("loadingProgress", { percent })}
          {percent !== null ? (
            <span className="absolute inset-x-0 bottom-0 h-0.5 origin-left bg-primary" style={{ transform: `scaleX(${percent / 100})` }} />
          ) : null}
        </div>
      </div>
    </div>
  );
}
