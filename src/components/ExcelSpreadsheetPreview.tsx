"use client";

import "@js-preview/excel/lib/index.css";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import { useDocumentPreviewConfig } from "../context";
import { useFocusInDialog } from "../hooks/useFocusInDialog";
import { cellAddress, EXCEL_UI_FONT, themeCanvasFont } from "../lib/excel-sheet";
import { ViewerLoading } from "./ViewerLoading";
import { ViewerMessage } from "./ViewerMessage";

/**
 * Read-only .xlsx/.xls preview styled after Microsoft Excel (formula bar, grey headers,
 * green selection, sheet tabs). The grid is rendered by x-spreadsheet (via @js-preview/excel)
 * on a canvas with hard-coded colours, so the canvas palette is remapped on its 2D context;
 * the DOM parts (selection, tabs, scrollbars) are styled with CSS below.
 *
 * Colours are literal on purpose: this is the document "paper", always light like Excel,
 * independent of the app theme.
 */
const EXCEL = {
  accent: "#217346",
  accentSoft: "rgba(33, 115, 70, 0.08)",
  headerBg: "#f3f3f3",
  headerSelectedBg: "rgba(33, 115, 70, 0.16)",
  headerText: "#444444",
  gridLine: "#d9d9d9",
  chromeBg: "#f3f3f3",
  chromeBorder: "#d4d4d4",
  text: "#222222",
  mutedText: "#666666",
  paper: "#ffffff",
  scrollTrack: "#f3f3f3",
  scrollThumb: "#c2c2c2",
  scrollThumbHover: "#a6a6a6",
} as const;

// x-spreadsheet's built-in canvas colours → Excel.
const CANVAS_FILL_MAP = new Map<string, string>([
  ["#f4f5f8", EXCEL.headerBg],
  ["#585757", EXCEL.headerText],
  ["rgba(75, 137, 255, 0.08)", EXCEL.headerSelectedBg],
]);
const CANVAS_STROKE_MAP = new Map<string, string>([
  ["#e6e6e6", EXCEL.gridLine],
  ["#4b89ff", EXCEL.accent],
]);

const THEMED_CONTEXTS = new WeakSet<CanvasRenderingContext2D>();

/** Remap the colours/fonts x-spreadsheet assigns on this canvas context (instance-level, no global patch). */
function applyExcelCanvasTheme(host: HTMLElement) {
  const canvas = host.querySelector("canvas");
  const ctx = canvas?.getContext("2d");
  if (!ctx || THEMED_CONTEXTS.has(ctx)) return;

  const proto = CanvasRenderingContext2D.prototype;
  const remap = (property: "fillStyle" | "strokeStyle" | "font", transform: (value: string) => string) => {
    const descriptor = Object.getOwnPropertyDescriptor(proto, property);
    if (!descriptor?.set || !descriptor.get) return;
    Object.defineProperty(ctx, property, {
      configurable: true,
      get() {
        return descriptor.get!.call(this);
      },
      set(value: unknown) {
        descriptor.set!.call(this, typeof value === "string" ? transform(value) : value);
      },
    });
  };

  remap("fillStyle", (value) => CANVAS_FILL_MAP.get(value) ?? value);
  remap("strokeStyle", (value) => CANVAS_STROKE_MAP.get(value) ?? value);
  remap("font", themeCanvasFont);
  THEMED_CONTEXTS.add(ctx);
}

type SelectedCell = { cell?: { text?: unknown } | null; rowIndex: number; columnIndex: number };
type SheetData = {
  selector?: { ri?: number; ci?: number };
  getCell?: (rowIndex: number, columnIndex: number) => { text?: unknown } | null | undefined;
};
type Previewer = {
  preview(data: ArrayBuffer): Promise<void>;
  destroy(): void;
  reload?: () => void;
  /** x-spreadsheet instance kept by @js-preview/excel (internal API, read defensively). */
  xs?: { sheet?: { data?: SheetData; table?: { render?: () => void }; editor?: { setOffset?: (offset: unknown) => void } } };
  offset?: unknown;
  observer?: MutationObserver;
};

/**
 * The library keeps its editors read-only from a MutationObserver that also blurs whatever has focus
 * in the page, on every change of the grid. Do the same job without taking focus away.
 */
function keepReadOnly(previewer: Previewer, host: HTMLElement): MutationObserver {
  const lock = () =>
    host.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("input, textarea").forEach((field) => {
      if (!field.readOnly) field.readOnly = true;
    });
  previewer.observer?.disconnect();
  const observer = new MutationObserver(lock);
  observer.observe(host, { childList: true, subtree: true });
  lock();
  return observer;
}

/** The bundled x-spreadsheet does not repaint after a selection, leaving the old row/column headers highlighted. */
function repaintGrid(previewer: Previewer | null) {
  try {
    previewer?.xs?.sheet?.table?.render?.();
    // Embedded images are painted on top of the grid by the library's setOffset hook.
    previewer?.xs?.sheet?.editor?.setOffset?.(previewer.offset);
  } catch {
    // Cosmetic only.
  }
}

/** Address + content of the selected cell in the active sheet (A1 when the sheet has no selection). */
function readActiveSelection(previewer: Previewer | null) {
  try {
    const data = previewer?.xs?.sheet?.data;
    const rowIndex = data?.selector?.ri ?? 0;
    const columnIndex = data?.selector?.ci ?? 0;
    const text = rowIndex >= 0 && columnIndex >= 0 ? data?.getCell?.(rowIndex, columnIndex)?.text : undefined;
    return { address: cellAddress(rowIndex, columnIndex), content: text === undefined || text === null ? "" : String(text) };
  } catch {
    return { address: "A1", content: "" };
  }
}

export function ExcelSpreadsheetPreview({
  buffer,
  onRenderError,
  isFullscreen = false,
  fillParent = false,
}: {
  buffer: ArrayBuffer;
  onRenderError?: () => void;
  isFullscreen?: boolean;
  fillParent?: boolean;
}) {
  const { t } = useDocumentPreviewConfig();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [selection, setSelection] = useState({ address: "A1", content: "" });
  const expand = isFullscreen || fillParent;
  useFocusInDialog(rootRef, status === "ready");

  useEffect(() => {
    let cancelled = false;
    let previewer: Previewer | null = null;
    let rafId = 0;
    let focusTimer = 0;
    let readOnlyObserver: MutationObserver | null = null;

    // x-spreadsheet sizes its canvas off the host's current layout box, so
    // initializing before the container has settled (e.g. right after a modal
    // mount/animation) can hand it a zero-size box and throw intermittently.
    // Poll layout via rAF instead of a fixed delay, bounded so it can't hang.
    const waitForLayout = (host: HTMLDivElement) =>
      new Promise<void>((resolve) => {
        let attempts = 0;
        const check = () => {
          if (cancelled || (host.clientWidth > 0 && host.clientHeight > 0) || attempts >= 30) {
            resolve();
            return;
          }
          attempts += 1;
          rafId = window.requestAnimationFrame(check);
        };
        check();
      });

    const host = hostRef.current;
    if (!host) return;
    host.replaceChildren();

    void waitForLayout(host)
      .then(() => Promise.all([import("@js-preview/excel"), import("../lib/spreadsheet-preview")]))
      .then(async ([{ default: jsPreviewExcel }, { prepareWorkbookCells, isLegacySpreadsheet, prepareSpreadsheetPreview }]) => {
        if (cancelled || !hostRef.current) return;
        // Names lie (or have no extension): look at the bytes.
        const isXls = isLegacySpreadsheet(buffer);
        previewer = jsPreviewExcel.init(hostRef.current, {
          xls: isXls,
          minColLength: 30,
          minRowLength: 100,
          showContextmenu: false,
          beforeTransformData: prepareWorkbookCells,
          cellSelected: ({ cell, rowIndex, columnIndex }: SelectedCell) => {
            const text = cell?.text;
            setSelection({
              address: cellAddress(rowIndex, columnIndex),
              content: text === undefined || text === null ? "" : String(text),
            });
            repaintGrid(previewer);
          },
          cellsSelected: () => repaintGrid(previewer),
        } as unknown as Parameters<typeof jsPreviewExcel.init>[1]) as unknown as Previewer;
        // The canvas exists right after init; theme it before the workbook is drawn.
        applyExcelCanvasTheme(hostRef.current);
        readOnlyObserver = keepReadOnly(previewer, hostRef.current);
        // One blur is already scheduled by init (200 ms): give focus back to the document afterwards.
        focusTimer = window.setTimeout(() => {
          const root = rootRef.current;
          if (document.activeElement === document.body && root?.closest("[role='dialog']")) root.focus({ preventScroll: true });
        }, 260);
        const previewBuffer = isXls ? buffer : await prepareSpreadsheetPreview(buffer);
        if (cancelled) return;
        await previewer.preview(previewBuffer);
        if (!cancelled) {
          setStatus("ready");
          // Show the real content of the initially selected cell (A1) in the formula bar.
          setSelection(readActiveSelection(previewer));
          // x-spreadsheet sizes its internal layout (grid + sheet-tab footer) off
          // the host's height at this exact moment. In fill-parent hosts the flex
          // box can still be a frame or two away from its final size, leaving a
          // gap below the footer. Re-dispatch resize on the next two frames.
          requestAnimationFrame(() => {
            requestAnimationFrame(() => {
              if (!cancelled) window.dispatchEvent(new Event("resize"));
            });
          });
        }
      })
      .catch((err) => {
        console.error("Failed to render Excel preview:", err);
        if (!cancelled) {
          setStatus("error");
          onRenderError?.();
        }
      });

    const handleResize = () => previewer?.reload?.();
    window.addEventListener("resize", handleResize);
    // Switching sheet does not emit cell-selected: refresh the formula bar from the new active sheet.
    const handleSheetTabClick = (event: MouseEvent) => {
      if (!(event.target instanceof Element) || !event.target.closest(".x-spreadsheet-bottombar")) return;
      window.requestAnimationFrame(() => {
        if (!cancelled) setSelection(readActiveSelection(previewer));
      });
    };
    host.addEventListener("click", handleSheetTabClick);

    return () => {
      cancelled = true;
      window.removeEventListener("resize", handleResize);
      host.removeEventListener("click", handleSheetTabClick);
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(focusTimer);
      readOnlyObserver?.disconnect();
      try {
        previewer?.destroy();
      } catch {
        // Already torn down.
      }
      host.replaceChildren();
    };
  }, [buffer, onRenderError]);

  // Resize the canvas when toggling fullscreen.
  useEffect(() => {
    const timer = setTimeout(() => window.dispatchEvent(new Event("resize")), 100);
    return () => clearTimeout(timer);
  }, [isFullscreen]);

  if (status === "error") return <ViewerMessage message={t("spreadsheetUnavailable")} error />;

  const cssVariables = {
    "--xl-accent": EXCEL.accent,
    "--xl-accent-soft": EXCEL.accentSoft,
    "--xl-chrome-bg": EXCEL.chromeBg,
    "--xl-chrome-border": EXCEL.chromeBorder,
    "--xl-text": EXCEL.text,
    "--xl-muted": EXCEL.mutedText,
    "--xl-paper": EXCEL.paper,
    "--xl-scroll-track": EXCEL.scrollTrack,
    "--xl-scroll-thumb": EXCEL.scrollThumb,
    "--xl-scroll-thumb-hover": EXCEL.scrollThumbHover,
    "--xl-ui-font": EXCEL_UI_FONT,
  } as CSSProperties;

  return (
    <div ref={rootRef} tabIndex={-1} className={`excel-viewer outline-hidden relative flex w-full flex-col ${expand ? "h-full flex-1" : ""}`} style={cssVariables}>
      <style>{EXCEL_VIEWER_CSS}</style>

      {/* Formula bar: name box + fx + cell content (read-only). */}
      <div className="excel-formula-bar flex h-8 shrink-0 items-stretch">
        <div className="excel-name-box flex w-24 shrink-0 items-center px-2" aria-label={t("cellAddress")} title={t("cellAddress")}>
          {selection.address}
        </div>
        <div className="excel-fx flex w-10 shrink-0 items-center justify-center" aria-hidden="true">
          <span>fx</span>
        </div>
        <div className="excel-formula-content min-w-0 grow truncate px-2 leading-8 select-text" aria-label={t("cellContent")} title={selection.content}>
          {selection.content}
        </div>
      </div>

      <div className={`relative ${expand ? "min-h-0 flex-1" : ""}`}>
        {status === "loading" ? <ViewerLoading kind="xlsx" /> : null}
        <div ref={hostRef} className="w-full" style={expand ? { height: "100%" } : { height: 600, minHeight: 600 }} />
      </div>
    </div>
  );
}

const EXCEL_VIEWER_CSS = `
.excel-viewer {
  background: var(--xl-paper);
  color: var(--xl-text);
  font-family: var(--xl-ui-font);
}
.excel-viewer .excel-formula-bar {
  background: var(--xl-paper);
  border-bottom: 1px solid var(--xl-chrome-border);
  font-size: 13px;
}
.excel-viewer .excel-name-box {
  border-right: 1px solid var(--xl-chrome-border);
  color: var(--xl-text);
  font-variant-numeric: tabular-nums;
}
.excel-viewer .excel-fx {
  border-right: 1px solid var(--xl-chrome-border);
  color: var(--xl-muted);
  font-family: Cambria, Caladea, Georgia, serif;
  font-style: italic;
  font-size: 14px;
}
.excel-viewer .excel-formula-content { color: var(--xl-text); }

.excel-viewer .x-spreadsheet,
.excel-viewer .x-spreadsheet-sheet,
.excel-viewer .x-spreadsheet-table {
  background-color: var(--xl-paper) !important;
  color: var(--xl-text) !important;
  font-family: var(--xl-ui-font) !important;
}
.excel-viewer .x-spreadsheet { position: relative !important; }

/* Selection: Excel green border + soft fill, square fill handle. */
.excel-viewer .x-spreadsheet-selector .x-spreadsheet-selector-area {
  border: 2px solid var(--xl-accent) !important;
  background: var(--xl-accent-soft) !important;
}
.excel-viewer .x-spreadsheet-selector .x-spreadsheet-selector-corner {
  background: var(--xl-accent) !important;
  border: 1px solid var(--xl-paper) !important;
  width: 7px !important;
  height: 7px !important;
}
.excel-viewer .x-spreadsheet-selector .x-spreadsheet-selector-clipboard,
.excel-viewer .x-spreadsheet-selector .x-spreadsheet-selector-autofill {
  border-color: var(--xl-accent) !important;
}

/* Sheet tabs. Kept in normal flow: x-spreadsheet reserves their height below the grid,
   so taking them out of flow leaves an empty strip under the tabs. */
.excel-viewer .x-spreadsheet-bottombar {
  height: 40px !important;
  line-height: 40px !important;
  padding: 0 0 0 8px !important;
  background-color: var(--xl-chrome-bg) !important;
  border-top: 1px solid var(--xl-chrome-border) !important;
  color: var(--xl-text) !important;
  z-index: 40 !important;
}
.excel-viewer .x-spreadsheet-menu > li {
  height: 39px !important;
  line-height: 39px !important;
  padding: 0 16px !important;
  margin: 0 !important;
  border-right: 1px solid var(--xl-chrome-border) !important;
  color: var(--xl-text) !important;
  font-size: 13px !important;
  font-weight: 400 !important;
  background: transparent !important;
  border-bottom: 0 !important;
}
.excel-viewer .x-spreadsheet-menu > li:hover {
  background: color-mix(in srgb, var(--xl-chrome-border) 45%, transparent) !important;
}
.excel-viewer .x-spreadsheet-menu > li.active {
  background: var(--xl-paper) !important;
  color: var(--xl-accent) !important;
  font-weight: 600 !important;
  box-shadow: inset 0 -3px 0 var(--xl-accent) !important;
}

/* Scrollbars: thin grey like Excel, always visible. */
.excel-viewer .x-spreadsheet-scrollbar {
  opacity: 1 !important;
  visibility: visible !important;
  display: block !important;
  z-index: 50 !important;
  background-color: var(--xl-scroll-track) !important;
  scrollbar-width: thin !important;
  scrollbar-color: var(--xl-scroll-thumb) var(--xl-scroll-track) !important;
}
.excel-viewer .x-spreadsheet-scrollbar.horizontal { height: 14px !important; }
.excel-viewer .x-spreadsheet-scrollbar.vertical { right: 0 !important; width: 14px !important; }
.excel-viewer .x-spreadsheet-scrollbar::-webkit-scrollbar { width: 10px !important; height: 10px !important; display: block !important; }
.excel-viewer .x-spreadsheet-scrollbar::-webkit-scrollbar-track { background: var(--xl-scroll-track) !important; }
.excel-viewer .x-spreadsheet-scrollbar::-webkit-scrollbar-thumb {
  background-color: var(--xl-scroll-thumb) !important;
  border-radius: 5px !important;
  border: 2px solid var(--xl-scroll-track) !important;
}
.excel-viewer .x-spreadsheet-scrollbar::-webkit-scrollbar-thumb:hover { background-color: var(--xl-scroll-thumb-hover) !important; }
`;
