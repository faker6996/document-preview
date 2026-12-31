import { resolveDocumentExtension, resolveDocumentViewerKind } from "./document-kind";

export type ArchiveEntry = {
  path: string;
  name: string;
  directory: boolean;
  sizeBytes: number;
  compressedBytes: number;
  previewable: boolean;
};

/** Maximum uncompressed size (25 MB) allowed for inline preview of a single file inside a ZIP. */
export const MAX_ARCHIVE_PREVIEW_BYTES = 25 * 1024 * 1024;

/** Ignore macOS archive metadata entries (__MACOSX/..., .DS_Store). */
export function isArchiveNoiseEntry(path: string): boolean {
  const normalized = path.replace(/^\/+/, "");
  if (!normalized) return true;
  const segments = normalized.split("/");
  return segments[0] === "__MACOSX" || segments.some((segment) => segment === ".DS_Store");
}

export function getArchiveEntryName(path: string): string {
  const trimmed = path.replace(/\/+$/, "");
  return trimmed.split("/").pop() || trimmed;
}

/** Whether a single ZIP entry can safely be previewed inline (blocks nested archives & huge files). */
export function canPreviewArchiveEntry(path: string, directory: boolean, sizeBytes: number): boolean {
  if (directory || sizeBytes > MAX_ARCHIVE_PREVIEW_BYTES) return false;
  const kind = resolveDocumentViewerKind(resolveDocumentExtension(path));
  return kind !== "unsupported" && kind !== "legacy" && kind !== "archive";
}

export function sortArchiveEntries(entries: ArchiveEntry[]): ArchiveEntry[] {
  return [...entries].sort((a, b) => {
    if (a.directory !== b.directory) return a.directory ? -1 : 1;
    return a.path.localeCompare(b.path, undefined, { numeric: true, sensitivity: "base" });
  });
}

export type ArchiveRow = ArchiveEntry & { depth: number; expanded: boolean };

/** Adds the folders that a ZIP only implies through its file paths. */
export function withImpliedFolders(entries: ArchiveEntry[]): ArchiveEntry[] {
  const byPath = new Map(entries.map((entry) => [entry.path, entry]));
  for (const { path } of entries) {
    const segments = path.replace(/\/+$/, "").split("/");
    for (let depth = 1; depth < segments.length; depth += 1) {
      const folder = `${segments.slice(0, depth).join("/")}/`;
      if (byPath.has(folder)) continue;
      byPath.set(folder, {
        path: folder,
        name: segments[depth - 1],
        directory: true,
        sizeBytes: 0,
        compressedBytes: 0,
        previewable: false,
      });
    }
  }
  return [...byPath.values()];
}

/** Depth-first rows of the folder tree, folders before files, skipping the content of closed folders. */
export function buildArchiveRows(entries: ArchiveEntry[], isExpanded: (path: string) => boolean): ArchiveRow[] {
  const children = new Map<string, ArchiveEntry[]>();
  for (const entry of withImpliedFolders(entries)) {
    const trimmed = entry.path.replace(/\/+$/, "");
    const parent = trimmed.includes("/") ? trimmed.slice(0, trimmed.lastIndexOf("/") + 1) : "";
    const siblings = children.get(parent);
    if (siblings) siblings.push(entry);
    else children.set(parent, [entry]);
  }
  const rows: ArchiveRow[] = [];
  const visit = (parent: string, depth: number) => {
    for (const entry of sortArchiveEntries(children.get(parent) ?? [])) {
      const expanded = entry.directory && isExpanded(entry.path);
      rows.push({ ...entry, depth, expanded });
      if (expanded) visit(entry.path, depth + 1);
    }
  };
  visit("", 0);
  return rows;
}

export function formatFileSize(bytes?: number | null): string {
  if (!bytes || bytes <= 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  return `${(bytes / 1024 / 1024 / 1024).toFixed(2)} GB`;
}
