"use client";

import type { ReactNode } from "react";
import { ChevronLeft, ChevronRight, Maximize2, Minimize2, X } from "lucide-react";
import { useDocumentPreviewConfig } from "../context";
import { IconButton } from "./IconButton";

/** Position in a list of files, with handlers that are undefined at either end. */
export type FileNavigation = { index: number; count: number; onPrevious?: () => void; onNext?: () => void };

export function ViewerHeader({
  title,
  detail,
  navigation,
  actions,
  isFullscreen,
  onToggleFullscreen,
  onClose,
}: {
  title: string;
  detail: string;
  navigation?: FileNavigation;
  actions: ReactNode;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onClose?: () => void;
}) {
  const { t } = useDocumentPreviewConfig();
  return (
    <div className="flex min-h-12 shrink-0 items-center justify-between gap-3 border-b border-border/60 bg-card px-3 py-2 select-none sm:px-4">
      <div className="flex w-0 min-w-0 flex-1 items-baseline gap-2">
        <div className="truncate text-sm font-semibold text-foreground" title={title}>
          {title}
        </div>
        <div className="hidden shrink-0 text-xs text-muted-foreground sm:block">{detail}</div>
      </div>
      <div className="flex items-center gap-0 sm:gap-2">
        {navigation ? (
          <div className="flex items-center border-border/60 sm:mr-1 sm:border-r sm:pr-2">
            <IconButton label={t("previousFile")} disabled={!navigation.onPrevious} onClick={navigation.onPrevious}>
              <ChevronLeft className="size-4" />
            </IconButton>
            <span className="hidden min-w-10 text-center sm:inline text-xs text-muted-foreground tabular-nums">
              {t("filePosition", { current: navigation.index + 1, total: navigation.count })}
            </span>
            <IconButton label={t("nextFile")} disabled={!navigation.onNext} onClick={navigation.onNext}>
              <ChevronRight className="size-4" />
            </IconButton>
          </div>
        ) : null}
        {actions}
        <IconButton label={t(isFullscreen ? "exitFullscreen" : "fullscreen")} onClick={onToggleFullscreen}>
          {isFullscreen ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
        </IconButton>
        {onClose ? (
          <IconButton label={t("close")} onClick={onClose}>
            <X className="size-4" />
          </IconButton>
        ) : null}
      </div>
    </div>
  );
}
