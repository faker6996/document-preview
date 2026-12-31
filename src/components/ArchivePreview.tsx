"use client";

import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ChevronRight, Download, Eye, File, Folder, FolderOpen, Loader2 } from "lucide-react";
import type JSZip from "jszip";
import { useDocumentPreviewConfig } from "../context";
import { useIncrementalCount } from "../hooks/useIncrementalCount";
import {
  type ArchiveEntry,
  type ArchiveRow,
  buildArchiveRows,
  canPreviewArchiveEntry,
  formatFileSize,
  getArchiveEntryName,
  isArchiveNoiseEntry,
  sortArchiveEntries,
} from "../lib/archive-utils";
import { cn } from "../lib/cn";
import { saveBlob } from "../lib/download";
import { IconButton } from "./IconButton";
import { FilterInput, ShowMore } from "./ListControls";
import { ViewerLoading } from "./ViewerLoading";
import { ViewerMessage } from "./ViewerMessage";

const ROW_STEP = 300;
/** Small archives open fully expanded; in large ones only the top level is shown. */
const EXPAND_ALL_LIMIT = 60;

type JsZipInternalEntry = JSZip.JSZipObject & {
  _data?: { uncompressedSize?: number; compressedSize?: number };
};

function readEntries(zip: JSZip): ArchiveEntry[] {
  const entries: ArchiveEntry[] = [];
  zip.forEach((path, file) => {
    if (isArchiveNoiseEntry(path)) return;
    const { _data: data } = file as JsZipInternalEntry;
    const sizeBytes = Number(data?.uncompressedSize ?? 0);
    entries.push({
      path,
      name: getArchiveEntryName(path),
      directory: file.dir,
      sizeBytes,
      compressedBytes: Number(data?.compressedSize ?? 0),
      previewable: canPreviewArchiveEntry(path, file.dir, sizeBytes),
    });
  });
  return entries;
}

export function ArchivePreview({
  buffer,
  onRenderError,
  renderEntryPreview,
}: {
  buffer: ArrayBuffer;
  onRenderError?: () => void;
  renderEntryPreview: (file: { url: string; name: string; sizeBytes: number }) => ReactNode;
}) {
  const { t } = useDocumentPreviewConfig();
  const [archive, setArchive] = useState<{ zip: JSZip; entries: ArchiveEntry[] } | null>(null);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState("");
  const [toggled, setToggled] = useState<ReadonlySet<string>>(new Set());
  const [selected, setSelected] = useState<{ entry: ArchiveEntry; blob: Blob; url: string } | null>(null);
  const [busyPath, setBusyPath] = useState<string | null>(null);
  const [failedEntry, setFailedEntry] = useState<string | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    void import("jszip")
      .then(({ default: JSZipLib }) => JSZipLib.loadAsync(buffer))
      .then((zip) => {
        if (!cancelled) setArchive({ zip, entries: readEntries(zip) });
      })
      .catch(() => {
        if (cancelled) return;
        setFailed(true);
        onRenderError?.();
      });
    return () => {
      cancelled = true;
    };
  }, [buffer, onRenderError]);

  const selectedUrl = selected?.url;
  useEffect(() => {
    if (selectedUrl) return () => URL.revokeObjectURL(selectedUrl);
  }, [selectedUrl]);

  const entries = archive?.entries;
  const files = useMemo(() => (entries ?? []).filter((entry) => !entry.directory), [entries]);
  const totalBytes = useMemo(() => files.reduce((sum, entry) => sum + entry.sizeBytes, 0), [files]);
  const term = query.trim().toLowerCase();
  const rows = useMemo<ArchiveRow[]>(() => {
    if (!entries) return [];
    if (term) {
      return sortArchiveEntries(files.filter((entry) => entry.path.toLowerCase().includes(term))).map((entry) => ({
        ...entry,
        depth: 0,
        expanded: false,
      }));
    }
    const openByDefault = entries.length <= EXPAND_ALL_LIMIT;
    return buildArchiveRows(entries, (path) => toggled.has(path) !== openByDefault);
  }, [entries, files, term, toggled]);
  const { count, hasMore, showMore, sentinelRef } = useIncrementalCount(rows.length, ROW_STEP, term);

  const toggleFolder = (path: string) =>
    setToggled((prev) => {
      const next = new Set(prev);
      if (!next.delete(path)) next.add(path);
      return next;
    });

  const extract = async (entry: ArchiveEntry, onBlob: (blob: Blob) => void) => {
    setBusyPath(entry.path);
    setFailedEntry(null);
    try {
      const blob = await archive?.zip.file(entry.path)?.async("blob");
      if (!blob) throw new Error("Missing archive entry");
      if (mountedRef.current) onBlob(blob);
    } catch {
      setFailedEntry(entry.name);
    } finally {
      setBusyPath(null);
    }
  };
  const openEntry = (entry: ArchiveEntry) => extract(entry, (blob) => setSelected({ entry, blob, url: URL.createObjectURL(blob) }));

  if (failed) return <ViewerMessage message={t("renderFailed")} error />;
  if (!archive) return <ViewerLoading kind="archive" />;
  if (archive.entries.length === 0) return <ViewerMessage message={t("archiveEmpty")} />;

  if (selected) {
    return (
      <div className="flex h-full min-h-0 flex-col bg-card">
        <div className="flex min-h-10 shrink-0 items-center gap-3 border-b border-border/60 bg-[var(--color-surface-1,var(--color-card))] px-3 py-1 text-xs select-none">
          <button
            type="button"
            onClick={() => setSelected(null)}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-md px-2 py-1 font-medium text-foreground transition-colors hover:bg-accent focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ArrowLeft className="size-3.5" />
            {t("backToArchive")}
          </button>
          <div className="min-w-0 flex-1 truncate text-center font-medium text-muted-foreground" title={selected.entry.path}>
            {selected.entry.path}
          </div>
          <IconButton label={t("download")} className="size-7" onClick={() => saveBlob(selected.blob, selected.entry.name)}>
            <Download className="size-3.5" />
          </IconButton>
        </div>
        <div className="flex min-h-0 flex-1 flex-col">
          {renderEntryPreview({ url: selected.url, name: selected.entry.name, sizeBytes: selected.entry.sizeBytes })}
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col bg-card">
      <div className="flex min-h-10 shrink-0 items-center justify-between gap-3 border-b border-border/60 bg-[var(--color-surface-1,var(--color-card))] px-3 py-1">
        <div className="shrink-0 text-xs font-medium text-muted-foreground tabular-nums">
          {t("archiveSummary", { count: files.length, size: formatFileSize(totalBytes) || "0 B" })}
        </div>
        <FilterInput value={query} onChange={setQuery} label={t("searchFiles")} />
      </div>
      {failedEntry ? (
        <div role="alert" className="shrink-0 border-b border-border/60 bg-destructive/10 px-4 py-2 text-xs text-destructive">
          {t("archiveEntryFailed", { name: failedEntry })}
        </div>
      ) : null}
      {rows.length === 0 ? (
        <ViewerMessage message={t("noMatchingFiles")} />
      ) : (
        <div className="thin-scrollbar min-h-0 flex-1 overflow-auto">
          <table className="w-full table-fixed border-separate border-spacing-0 text-sm">
            <thead>
              <tr className="text-left text-xs font-medium text-muted-foreground">
                <th scope="col" className="sticky top-0 z-10 border-b border-border/60 bg-muted px-4 py-2">{t("fileName")}</th>
                <th scope="col" className="sticky top-0 z-10 w-24 border-b border-border/60 bg-muted px-2 py-2 text-right sm:w-28 sm:px-4">{t("fileSize")}</th>
                <th scope="col" className="sticky top-0 z-10 w-24 border-b border-border/60 bg-muted" />
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, count).map((row) => (
                <ArchiveTableRow
                  key={row.path}
                  row={row}
                  label={term ? row.path : row.name}
                  busy={busyPath === row.path}
                  onToggle={() => toggleFolder(row.path)}
                  onOpen={() => void openEntry(row)}
                  onDownload={() => void extract(row, (blob) => saveBlob(blob, row.name))}
                />
              ))}
            </tbody>
          </table>
          {hasMore ? <ShowMore ref={sentinelRef} onClick={showMore} /> : null}
        </div>
      )}
    </div>
  );
}

function ArchiveTableRow({
  row,
  label,
  busy,
  onToggle,
  onOpen,
  onDownload,
}: {
  row: ArchiveRow;
  label: string;
  busy: boolean;
  onToggle: () => void;
  onOpen: () => void;
  onDownload: () => void;
}) {
  const { t } = useDocumentPreviewConfig();
  const Icon = row.directory ? (row.expanded ? FolderOpen : Folder) : File;
  const nameClass =
    "flex min-w-0 max-w-full items-center gap-2 rounded-sm text-left focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring";
  const name = (
    <>
      <ChevronRight
        aria-hidden="true"
        className={cn("size-3.5 shrink-0 text-muted-foreground transition-transform", row.expanded && "rotate-90", !row.directory && "invisible")}
      />
      <Icon className="size-4 shrink-0 text-muted-foreground" />
      <span className="truncate">{label}</span>
    </>
  );
  return (
    <tr className="transition-colors hover:bg-muted/35">
      <td className="border-b border-border/40 py-1.5 pr-2 align-middle" style={{ paddingLeft: 12 + row.depth * 18 }}>
        {row.directory ? (
          <button type="button" onClick={onToggle} aria-expanded={row.expanded} title={t(row.expanded ? "collapseFolder" : "expandFolder")} className={cn(nameClass, "font-medium text-foreground")}>
            {name}
          </button>
        ) : row.previewable ? (
          <button type="button" onClick={onOpen} disabled={busy} title={row.path} className={cn(nameClass, "text-foreground underline-offset-2 hover:underline")}>
            {name}
          </button>
        ) : (
          <span title={row.path} className={cn(nameClass, "text-muted-foreground")}>
            {name}
          </span>
        )}
      </td>
      <td className="border-b border-border/40 px-2 py-1.5 text-right text-xs text-muted-foreground tabular-nums sm:px-4">
        {row.directory ? "" : formatFileSize(row.sizeBytes) || "0 B"}
      </td>
      <td className="border-b border-border/40 px-2 py-1.5 text-right">
        {row.directory ? null : (
          <div className="inline-flex items-center justify-end gap-1">
            {row.previewable ? (
              <IconButton label={t("preview")} className="size-7" disabled={busy} onClick={onOpen}>
                {busy ? <Loader2 className="size-3.5 animate-spin" /> : <Eye className="size-3.5" />}
              </IconButton>
            ) : null}
            <IconButton label={t("download")} className="size-7" disabled={busy} onClick={onDownload}>
              <Download className="size-3.5" />
            </IconButton>
          </div>
        )}
      </td>
    </tr>
  );
}
