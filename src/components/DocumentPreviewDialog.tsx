"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useDocumentPreviewConfig } from "../context";
import { useLatest } from "../hooks/useLatest";
import { cn } from "../lib/cn";
import {
  type DocumentPreviewFile,
  type DocumentViewerKind,
  getDocumentPreviewFrame,
  resolveDocumentExtension,
  resolveDocumentViewerKind,
} from "../lib/document-kind";
import type { DocumentPreviewEvents } from "./DocumentViewer";
import { PreviewRoot } from "./PreviewRoot";
import { UniversalDocumentViewer } from "./UniversalDocumentViewer";

const CLOSE_ANIMATION_MS = 140;
const FOCUSABLE_SELECTOR =
  "a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), iframe, audio[controls], video[controls], embedpdf-container, [tabindex]:not([tabindex='-1'])";
/** Kinds that use the left/right arrows themselves, or scroll sideways with them. */
const ARROW_KEY_KINDS = new Set<DocumentViewerKind>(["pdf", "pptx", "xlsx", "csv", "code", "json", "xml", "video", "audio"]);

export type DocumentPreviewDialogProps = DocumentPreviewEvents & {
  /** File to show; `null` closes the dialog. */
  file: DocumentPreviewFile | null;
  onClose: () => void;
  /** Files to browse with the previous/next buttons; `file` is found by its URL. */
  files?: DocumentPreviewFile[];
  /** Called with the file to show next. Required for `files` to have an effect. */
  onFileChange?: (file: DocumentPreviewFile) => void;
};

/**
 * Modal document preview. The dialog width follows the document kind (A4 page, wide table,
 * slide, image...) and the viewer sizes its content area to match.
 */
export function DocumentPreviewDialog({ file, onClose, files, onFileChange, ...events }: DocumentPreviewDialogProps) {
  const { renderers, resolveUrl } = useDocumentPreviewConfig();
  const panelRef = useRef<HTMLDivElement | null>(null);
  const open = file !== null;
  // The last file stays on screen while the dialog fades out.
  const [shown, setShown] = useState(file);
  if (file && file !== shown) setShown(file);
  const closing = !open && shown !== null;

  useEffect(() => {
    if (!closing) return;
    const timer = window.setTimeout(() => setShown(null), CLOSE_ANIMATION_MS);
    return () => window.clearTimeout(timer);
  }, [closing]);

  const extension = shown ? resolveDocumentExtension(shown.name, shown.extension, shown.contentType) : "";
  const kind = resolveDocumentViewerKind(extension, shown?.contentType);
  const index = files && file && onFileChange ? files.findIndex((item) => item.url === file.url) : -1;
  const goTo = (target: number) => {
    const next = files?.[target];
    return next && onFileChange ? () => onFileChange(next) : undefined;
  };
  const navigation =
    files && files.length > 1 && index !== -1
      ? { index, count: files.length, onPrevious: goTo(index - 1), onNext: goTo(index + 1) }
      : undefined;

  const latest = useLatest({ onClose, navigation: ARROW_KEY_KINDS.has(kind) ? undefined : navigation });
  useEffect(() => {
    if (!open) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    panelRef.current?.focus({ preventScroll: true });
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key === "Escape") {
        if (!document.fullscreenElement) latest.current.onClose();
        return;
      }
      if (event.target instanceof Element && event.target.closest("input, textarea, select, [contenteditable='true']")) return;
      if (event.key === "ArrowLeft") latest.current.navigation?.onPrevious?.();
      if (event.key === "ArrowRight") latest.current.navigation?.onNext?.();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = overflow;
      previouslyFocused?.focus?.({ preventScroll: true });
    };
  }, [latest, open]);

  if (!shown || typeof document === "undefined") return null;

  const custom = renderers.find((item) =>
    item.match({
      url: resolveUrl(shown.url) || shown.url,
      name: shown.name,
      extension,
      contentType: shown.contentType,
      sizeBytes: shown.sizeBytes,
      kind,
    }),
  );
  const frame = custom?.frame ?? getDocumentPreviewFrame(kind);
  const focusEdge = (edge: "first" | "last") => {
    const focusable = Array.from(panelRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR) ?? []).filter(
      (element) => element.getClientRects().length > 0,
    );
    (focusable.at(edge === "first" ? 0 : -1) ?? panelRef.current)?.focus();
  };

  return createPortal(
    <PreviewRoot>
      <div
        className={cn("fixed inset-0 z-9999 flex items-center justify-center p-2 sm:p-4 md:p-6", closing && "udp-closing pointer-events-none")}
        style={{ overscrollBehavior: "contain" }}
      >
        <div className="udp-overlay absolute inset-0 bg-background/80 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />
        {/* Tabbing out of either end wraps around; also works for the PDF viewer's shadow DOM and iframes. */}
        <span tabIndex={open ? 0 : -1} onFocus={() => focusEdge("last")} />
        <div
          ref={panelRef}
          role="dialog"
          aria-modal="true"
          aria-label={shown.name}
          tabIndex={-1}
          className="udp-panel relative max-w-none overflow-hidden rounded-xl border border-border/40 bg-card text-card-foreground shadow-xl outline-hidden md:rounded-2xl"
          style={{ width: frame.width }}
        >
          <UniversalDocumentViewer
            {...events}
            key={shown.url}
            fileUrl={shown.url}
            fileName={shown.name}
            fileExt={shown.extension}
            contentType={shown.contentType}
            sizeBytes={shown.sizeBytes}
            seamless
            presentation="dialog"
            navigation={navigation}
            onClose={onClose}
          />
        </div>
        <span tabIndex={open ? 0 : -1} onFocus={() => focusEdge("first")} />
      </div>
    </PreviewRoot>,
    document.body,
  );
}
