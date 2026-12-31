"use client";

import { type CSSProperties, type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, Download, Loader2, RotateCcw } from "lucide-react";
import { type DocumentRendererFile, useDocumentPreviewConfig } from "../context";
import { useDocumentSource } from "../hooks/useDocumentSource";
import { useFileDownload } from "../hooks/useFileDownload";
import { useLatest } from "../hooks/useLatest";
import { formatFileSize } from "../lib/archive-utils";
import { cn } from "../lib/cn";
import { decodeText } from "../lib/decode-text";
import {
  type DocumentPreviewFile,
  type DocumentViewerKind,
  getDocumentPreviewFrame,
  resolveDocumentExtension,
  resolveDocumentViewerKind,
} from "../lib/document-kind";
import { INLINE_URL_RE } from "../lib/download";
import { ArchivePreview } from "./ArchivePreview";
import { CodeDocumentPreview } from "./CodeDocumentPreview";
import { ContentShell, ViewerChromeContext } from "./ContentShell";
import { CopyButton } from "./CopyButton";
import { CsvPreview } from "./CsvPreview";
import { DocxPreview } from "./DocxPreview";
import { ExcelSpreadsheetPreview } from "./ExcelSpreadsheetPreview";
import { HtmlDocumentPreview } from "./HtmlDocumentPreview";
import { ICON_BUTTON_CLASS } from "./IconButton";
import { ImagePreview } from "./ImagePreview";
import { MarkdownPreview } from "./MarkdownPreview";
import { AudioPreview, VideoPreview } from "./MediaPreview";
import { PdfDocumentPreview } from "./PdfDocumentPreview";
import { PowerPointSlidePreview } from "./PowerPointSlidePreview";
import { PreviewRoot } from "./PreviewRoot";
import { type FileNavigation, ViewerHeader } from "./ViewerHeader";
import { ViewerLoading } from "./ViewerLoading";
import { ViewerMessage } from "./ViewerMessage";

const TEXT_KINDS = new Set<DocumentViewerKind>(["text", "xml", "json", "csv", "code", "markdown", "html"]);
const MEDIA_KINDS = new Set<DocumentViewerKind>(["image", "video", "audio"]);
/** Kinds whose format says less than the extension ("ZIP", "TSX"). */
const EXTENSION_LABEL_KINDS = new Set<DocumentViewerKind>(["unsupported", "legacy", "code", "archive"]);

/** Why a preview failed. `status` is the HTTP status of `reason: "http"`. */
export type DocumentPreviewError = { reason: "http" | "network" | "render"; status?: number };

export type DocumentPreviewEvents = {
  /** The file was downloaded (or, for media, is ready to play). */
  onLoad?: (file: DocumentPreviewFile) => void;
  onError?: (file: DocumentPreviewFile, error: DocumentPreviewError) => void;
  onDownload?: (file: DocumentPreviewFile) => void;
  /** Extra buttons before the built-in ones in the header. */
  renderHeaderActions?: (file: DocumentPreviewFile) => ReactNode;
};

export type UniversalDocumentViewerProps = DocumentPreviewEvents & {
  fileUrl?: string | null;
  fileName: string;
  fileExt?: string | null;
  contentType?: string | null;
  sizeBytes?: number | null;
  /** Header title. Default: `fileName`. */
  title?: string;
  /** Shorter fixed height for inline use. */
  embedded?: boolean;
  /** No border or radius. */
  seamless?: boolean;
  showHeader?: boolean;
  /** Fill a flex parent instead of using a fixed height. */
  fillParent?: boolean;
  /** "dialog": size the viewport per document kind (see getDocumentPreviewFrame). Inline usages keep their fixed heights. */
  presentation?: "inline" | "dialog";
  /** Previous/next buttons in the header. */
  navigation?: FileNavigation;
  onClose?: () => void;
};

export function DocumentViewer({
  fileUrl,
  fileName,
  fileExt,
  contentType,
  sizeBytes,
  title,
  embedded = false,
  seamless = false,
  showHeader = true,
  fillParent = false,
  presentation = "inline",
  navigation,
  onClose,
  onLoad,
  onError,
  onDownload,
  renderHeaderActions,
}: UniversalDocumentViewerProps) {
  const { t, fetcher, resolveUrl, renderers, locale, fallbackEncoding } = useDocumentPreviewConfig();
  const frameRef = useRef<HTMLDivElement | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const url = !fileUrl || INLINE_URL_RE.test(fileUrl) ? fileUrl || "" : resolveUrl(fileUrl) || fileUrl;
  const extension = resolveDocumentExtension(fileName, fileExt, contentType);
  const kind = resolveDocumentViewerKind(extension, contentType);
  const rendererFile = useMemo<DocumentRendererFile>(
    () => ({ url, name: fileName, extension, contentType, sizeBytes, kind }),
    [contentType, extension, fileName, kind, sizeBytes, url],
  );
  const renderer = useMemo(() => renderers.find((item) => item.match(rendererFile)), [rendererFile, renderers]);
  const isMedia = !renderer && MEDIA_KINDS.has(kind);
  const needsBytes = renderer ? renderer.fetchContent !== false : !isMedia && kind !== "legacy" && kind !== "unsupported";
  const { source, reload } = useDocumentSource(url, needsBytes, fetcher);
  const buffer = source.status === "ready" ? source.buffer : null;
  const text = useMemo(
    () => (buffer && !renderer && TEXT_KINDS.has(kind) ? decodeText(buffer, { locale, fallbackEncoding }) : null),
    [buffer, fallbackEncoding, kind, locale, renderer],
  );

  // Always the newest callbacks and file, so inline ones from the app never restart effects.
  const file: DocumentPreviewFile = { url: fileUrl ?? "", name: fileName, extension: fileExt, contentType, sizeBytes };
  const eventsRef = useLatest({ onLoad, onError, onDownload, file });
  const reportLoad = useCallback(() => eventsRef.current.onLoad?.(eventsRef.current.file), [eventsRef]);
  const reportRenderError = useCallback(() => eventsRef.current.onError?.(eventsRef.current.file, { reason: "render" }), [eventsRef]);
  const reportDownload = useCallback(() => eventsRef.current.onDownload?.(eventsRef.current.file), [eventsRef]);
  const httpStatus = source.status === "error" ? source.httpStatus : undefined;
  useEffect(() => {
    if (source.status === "ready") reportLoad();
    if (source.status !== "error") return;
    eventsRef.current.onError?.(eventsRef.current.file, httpStatus ? { reason: "http", status: httpStatus } : { reason: "network" });
  }, [eventsRef, httpStatus, reportLoad, source.status]);

  const download = useFileDownload({ url, fileName, contentType, isMedia, buffer, onDownload: reportDownload });

  useEffect(() => {
    const handleChange = () => setIsFullscreen(document.fullscreenElement === frameRef.current);
    document.addEventListener("fullscreenchange", handleChange);
    return () => document.removeEventListener("fullscreenchange", handleChange);
  }, []);
  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement === frameRef.current) await document.exitFullscreen();
      else await frameRef.current?.requestFullscreen();
    } catch {
      // Not available (iPhone Safari) or refused by the browser.
    }
  };

  const viewportStyle = ((): CSSProperties | undefined => {
    if (isFullscreen) return { flex: "1 1 0", minHeight: 0 };
    if (fillParent) return undefined;
    if (presentation === "dialog") {
      const { viewportHeight } = renderer?.frame ?? getDocumentPreviewFrame(kind);
      return viewportHeight ? { height: viewportHeight } : undefined;
    }
    return embedded ? { height: "min(58vh, 700px)", minHeight: "460px" } : { height: "78vh", minHeight: "680px" };
  })();

  const displayTitle = title || fileName;
  const label = EXTENSION_LABEL_KINDS.has(kind) ? extension.toUpperCase() || t("preview") : kind.toUpperCase();
  const detail = [label, formatFileSize(sizeBytes)].filter(Boolean).join(" · ");
  const copyButton = text !== null ? <CopyButton text={text} className={showHeader ? undefined : "size-7"} /> : null;
  const chrome = { title: displayTitle, copyButton: showHeader ? null : copyButton };

  const downloadIcon = download.busy ? (
    <Loader2 className="size-4 animate-spin" />
  ) : download.failed ? (
    <AlertCircle className="size-4 text-destructive" />
  ) : (
    <Download className="size-4" />
  );
  const downloadAction = url ? (
    <a
      {...download.linkProps}
      className="inline-flex h-9 items-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
    >
      {download.busy ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />}
      {t("download")}
    </a>
  ) : null;
  const retryAction = (onRetry: () => void) => (
    <button
      type="button"
      onClick={onRetry}
      className="inline-flex h-9 items-center gap-2 rounded-md border border-border px-4 text-sm font-medium text-foreground transition-colors hover:bg-accent focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
    >
      <RotateCcw className="size-4" />
      {t("retry")}
    </button>
  );

  const renderBuiltIn = (): ReactNode => {
    // Media elements load and stream the URL by themselves.
    if (kind === "image") {
      const fit = isFullscreen ? "fullscreen" : presentation === "dialog" ? "dialog" : "inline";
      return <ImagePreview url={url} alt={displayTitle} fit={fit} onLoad={reportLoad} onRenderError={reportRenderError} />;
    }
    if (kind === "video") return <VideoPreview url={url} onLoad={reportLoad} onRenderError={reportRenderError} />;
    if (kind === "audio") {
      return <AudioPreview url={url} fileName={displayTitle} sizeBytes={sizeBytes} onLoad={reportLoad} onRenderError={reportRenderError} />;
    }
    if (!buffer) return null;
    switch (kind) {
      case "pdf":
        return <PdfDocumentPreview buffer={buffer} fileName={fileName} />;
      case "docx":
        return <DocxPreview buffer={buffer} onRenderError={reportRenderError} />;
      case "pptx":
        return <PowerPointSlidePreview buffer={buffer} onRenderError={reportRenderError} />;
      case "xlsx":
        return (
          <ExcelSpreadsheetPreview
            buffer={buffer}
            onRenderError={reportRenderError}
            isFullscreen={isFullscreen}
            // In a dialog the viewport already has the right height for the kind; fill it instead of the fixed 600px.
            fillParent={fillParent || presentation === "dialog"}
          />
        );
      case "archive":
        return (
          <ArchivePreview
            buffer={buffer}
            onRenderError={reportRenderError}
            renderEntryPreview={(entry) => (
              <DocumentViewer key={entry.url} fileUrl={entry.url} fileName={entry.name} sizeBytes={entry.sizeBytes} showHeader={false} fillParent seamless />
            )}
          />
        );
    }
    if (text === null) return <ViewerMessage message={t("unavailable")} />;
    switch (kind) {
      case "csv":
        return <CsvPreview text={text} />;
      case "markdown":
        return <MarkdownPreview text={text} onRenderError={reportRenderError} />;
      case "html":
        return <HtmlDocumentPreview text={text} title={displayTitle} />;
      case "text":
        return (
          <ContentShell>
            <pre className="m-0 min-h-full p-5 font-mono text-sm leading-relaxed whitespace-pre-wrap text-foreground select-text">{text}</pre>
          </ContentShell>
        );
      default:
        return (
          <ContentShell contentClassName="grid">
            <CodeDocumentPreview value={text} extension={extension || kind} />
          </ContentShell>
        );
    }
  };

  const renderContent = (): ReactNode => {
    if (!url) return <ViewerMessage message={t("fileUrlUnavailable")} error />;
    if (source.status === "loading") return <ViewerLoading kind={renderer ? undefined : kind} percent={source.percent} />;
    if (source.status === "error") {
      return (
        <ViewerMessage
          message={source.httpStatus ? t("loadFailed", { status: source.httpStatus }) : t("renderFailed")}
          error
          action={
            <>
              {retryAction(reload)}
              {downloadAction}
            </>
          }
        />
      );
    }
    if (renderer) return renderer.render({ ...rendererFile, buffer });
    if (kind === "legacy" || kind === "unsupported") {
      return <ViewerMessage message={t(kind === "legacy" ? "legacyUnsupported" : "unsupported")} action={downloadAction} />;
    }
    return renderBuiltIn();
  };

  return (
    <PreviewRoot>
      <div
        ref={frameRef}
        className={cn(
          "relative overflow-hidden bg-card text-foreground",
          !seamless && "rounded-lg border border-border/60",
          (fillParent || isFullscreen) && "flex flex-col",
          fillParent && "min-h-0 w-full flex-1",
        )}
      >
        {showHeader ? (
          <ViewerHeader
            title={displayTitle}
            detail={detail}
            navigation={navigation}
            isFullscreen={isFullscreen}
            onToggleFullscreen={() => void toggleFullscreen()}
            onClose={onClose}
            actions={
              <>
                {renderHeaderActions?.(file)}
                {copyButton}
                {url ? (
                  <a
                    {...download.linkProps}
                    className={ICON_BUTTON_CLASS}
                    aria-label={t("download")}
                    aria-busy={download.busy || undefined}
                    title={download.failed ? t("downloadFailed") : t("download")}
                  >
                    {downloadIcon}
                  </a>
                ) : null}
              </>
            }
          />
        ) : null}
        <span className="sr-only" role="status">
          {download.failed ? t("downloadFailed") : ""}
        </span>
        <div className={cn("thin-scrollbar relative overflow-auto bg-card", fillParent && "min-h-0 flex-1")} style={viewportStyle}>
          <ViewerChromeContext.Provider value={chrome}>
            <div key={url} className="h-full w-full">
              {renderContent()}
            </div>
          </ViewerChromeContext.Provider>
        </div>
      </div>
    </PreviewRoot>
  );
}
