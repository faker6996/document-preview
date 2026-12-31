"use client";

import { useState } from "react";
import { Loader2, Music } from "lucide-react";
import { useDocumentPreviewConfig } from "../context";
import { formatFileSize } from "../lib/archive-utils";
import { cn } from "../lib/cn";
import { ViewerMessage } from "./ViewerMessage";

type MediaProps = { url: string; onLoad?: () => void; onRenderError?: () => void };

export function VideoPreview({ url, onLoad, onRenderError }: MediaProps) {
  const { t } = useDocumentPreviewConfig();
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  if (status === "error") return <ViewerMessage message={t("mediaPlaybackFailed")} error />;

  return (
    <div className="relative flex h-full min-h-full w-full items-center justify-center bg-black/95 p-3">
      {status === "loading" ? (
        <div role="status" className="pointer-events-none absolute inset-0 flex items-center justify-center gap-3 text-sm text-white/75">
          <Loader2 className="size-5 animate-spin" />
          {t("loading")}
        </div>
      ) : null}
      <video
        src={url}
        controls
        playsInline
        preload="metadata"
        onLoadedMetadata={() => {
          setStatus("ready");
          onLoad?.();
        }}
        onError={() => {
          setStatus("error");
          onRenderError?.();
        }}
        className={cn("max-h-full max-w-full rounded-md outline-hidden transition-opacity duration-150", status === "ready" ? "opacity-100" : "opacity-0")}
      />
    </div>
  );
}

export function AudioPreview({
  url,
  fileName,
  sizeBytes,
  onLoad,
  onRenderError,
}: MediaProps & { fileName: string; sizeBytes?: number | null }) {
  const { t } = useDocumentPreviewConfig();
  const [failed, setFailed] = useState(false);
  if (failed) return <ViewerMessage message={t("mediaPlaybackFailed")} error />;

  const size = formatFileSize(sizeBytes);
  return (
    <div className="flex h-full min-h-full w-full flex-col items-center justify-center gap-5 bg-card px-6 py-8">
      <div className="flex max-w-full flex-col items-center gap-2 text-center">
        <div className="flex size-14 items-center justify-center rounded-2xl bg-muted text-foreground">
          <Music className="size-7" />
        </div>
        <div className="max-w-full truncate text-sm font-semibold text-foreground" title={fileName}>
          {fileName}
        </div>
        {size ? <div className="text-xs text-muted-foreground">{size}</div> : null}
      </div>
      <audio
        src={url}
        controls
        preload="metadata"
        onLoadedMetadata={onLoad}
        onError={() => {
          setFailed(true);
          onRenderError?.();
        }}
        className="w-full max-w-md"
      />
    </div>
  );
}
