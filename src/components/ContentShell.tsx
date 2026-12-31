"use client";

import {
  createContext,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { ChevronDown, ChevronUp, Minus, Plus, Printer, Search, X } from "lucide-react";
import { useDocumentPreviewConfig } from "../context";
import { useFocusInDialog } from "../hooks/useFocusInDialog";
import { useTextSearch } from "../hooks/useTextSearch";
import { cn } from "../lib/cn";
import { printHtml } from "../lib/print";
import { nextSlideZoom } from "../lib/slide-viewer";
import { FocusRing } from "./FocusRing";
import { IconButton } from "./IconButton";

const INTERACTIVE_SELECTOR = "a, button, input, select, textarea, [contenteditable='true']";
const MIN_ZOOM = 0.25;
const MAX_ZOOM = 4;
/** Horizontal space kept around a page when it is fitted to the width. */
const FIT_PADDING = 32;

/** Set by the viewer: document title and, when there is no header, the copy button to show in the toolbar. */
export const ViewerChromeContext = createContext<{ title: string; copyButton: ReactNode }>({ title: "", copyButton: null });

function isInteractiveTarget(target: EventTarget | null): boolean {
  return target instanceof Element && Boolean(target.closest(INTERACTIVE_SELECTOR));
}

function selectContents(element: Element) {
  const selection = window.getSelection();
  if (!selection) return;
  const range = document.createRange();
  range.selectNodeContents(element);
  selection.removeAllRanges();
  selection.addRange(range);
}

/** Toolbar (search, zoom, print) above a scrollable document; shared by Word, Markdown, code, text and CSV. */
export function ContentShell({
  children,
  toolbarStart,
  searchable = true,
  zoomable = true,
  fitWidth,
  printMargin,
  getPrintHtml,
  className,
  contentClassName,
}: {
  children: ReactNode;
  toolbarStart?: ReactNode;
  searchable?: boolean;
  zoomable?: boolean;
  /** Natural content width in px: narrower viewports scale the page down to fit. */
  fitWidth?: number | null;
  /** CSS `@page` margin, for documents that bring their own margins. */
  printMargin?: string;
  /** Default: the rendered content. */
  getPrintHtml?: () => string;
  className?: string;
  contentClassName?: string;
}) {
  const { t } = useDocumentPreviewConfig();
  const { title, copyButton } = useContext(ViewerChromeContext);
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [zoom, setZoom] = useState<number | null>(null);
  const [viewportWidth, setViewportWidth] = useState(0);
  const { count, index, move } = useTextSearch(contentRef, scrollerRef, searchOpen ? query : "");
  useFocusInDialog(scrollerRef);

  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!fitWidth || !scroller || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([entry]) => setViewportWidth(entry.contentRect.width));
    observer.observe(scroller);
    return () => observer.disconnect();
  }, [fitWidth]);

  const defaultZoom =
    fitWidth && viewportWidth > 0 ? Math.max(MIN_ZOOM, Math.min(1, (viewportWidth - FIT_PADDING) / fitWidth)) : 1;
  const scale = zoom ?? defaultZoom;
  const zoomBy = (direction: 1 | -1) => setZoom(Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, nextSlideZoom(scale, direction))));

  const openSearch = () => {
    setSearchOpen(true);
    // Already open: select the text so typing replaces it.
    searchInputRef.current?.select();
  };
  const closeSearch = () => {
    setSearchOpen(false);
    scrollerRef.current?.focus({ preventScroll: true });
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
    const key = event.key.toLowerCase();
    if (key === "f" && searchable) {
      event.preventDefault();
      openSearch();
    } else if (key === "a" && !isInteractiveTarget(event.target) && contentRef.current) {
      event.preventDefault();
      selectContents(contentRef.current);
    }
  };
  const handleSearchKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      event.preventDefault();
      move(event.shiftKey ? -1 : 1);
    } else if (event.key === "Escape") {
      // Close the search, not the dialog.
      event.preventDefault();
      event.stopPropagation();
      closeSearch();
    }
  };
  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (!isInteractiveTarget(event.target)) event.currentTarget.focus({ preventScroll: true });
  };
  const print = () => printHtml(getPrintHtml?.() ?? contentRef.current?.innerHTML ?? "", title, { pageMargin: printMargin });

  return (
    <div className="flex h-full min-h-0 w-full flex-col bg-card" onKeyDown={handleKeyDown}>
      <div className="flex min-h-10 shrink-0 items-center gap-2 border-b border-border/60 bg-[var(--color-surface-1,var(--color-card))] px-3 py-1 text-xs text-muted-foreground select-none">
        <div className={cn("min-w-0 flex-1 items-center gap-3", searchOpen ? "hidden sm:flex" : "flex")}>{toolbarStart}</div>
        {searchOpen ? (
          <div role="search" className="flex min-w-0 flex-1 items-center gap-0.5 sm:max-w-sm">
            <input
              ref={searchInputRef}
              autoFocus
              type="text"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={handleSearchKeyDown}
              placeholder={t("searchPlaceholder")}
              aria-label={t("searchPlaceholder")}
              className="h-7 min-w-0 flex-1 rounded-md border border-border bg-background px-2 text-xs text-foreground outline-hidden placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
            />
            <span className="min-w-14 px-1 text-center whitespace-nowrap tabular-nums" aria-live="polite">
              {!query ? "" : count ? t("searchPosition", { current: index + 1, total: count }) : t("noMatches")}
            </span>
            <IconButton label={t("previousMatch")} className="size-7" disabled={!count} onClick={() => move(-1)}>
              <ChevronUp className="size-4" />
            </IconButton>
            <IconButton label={t("nextMatch")} className="size-7" disabled={!count} onClick={() => move(1)}>
              <ChevronDown className="size-4" />
            </IconButton>
            <IconButton label={t("closeSearch")} className="size-7" onClick={closeSearch}>
              <X className="size-3.5" />
            </IconButton>
          </div>
        ) : searchable ? (
          <IconButton label={t("search")} className="size-7" onClick={openSearch}>
            <Search className="size-3.5" />
          </IconButton>
        ) : null}
        {zoomable ? (
          <div className="flex shrink-0 items-center">
            <IconButton label={t("zoomOut")} className="size-7" disabled={scale <= MIN_ZOOM} onClick={() => zoomBy(-1)}>
              <Minus className="size-3.5" />
            </IconButton>
            <button
              type="button"
              onClick={() => setZoom(null)}
              title={t("resetView")}
              aria-label={`${Math.round(scale * 100)}%, ${t("resetView")}`}
              className="h-7 w-11 rounded-md text-center tabular-nums transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
            >
              {Math.round(scale * 100)}%
            </button>
            <IconButton label={t("zoomIn")} className="size-7" disabled={scale >= MAX_ZOOM} onClick={() => zoomBy(1)}>
              <Plus className="size-3.5" />
            </IconButton>
          </div>
        ) : null}
        <IconButton label={t("print")} className="size-7" onClick={print}>
          <Printer className="size-3.5" />
        </IconButton>
        {copyButton}
      </div>
      <div className="relative flex min-h-0 flex-1 flex-col">
        <div
          ref={scrollerRef}
          role="region"
          aria-label={title}
          tabIndex={0}
          onPointerDown={handlePointerDown}
          className={cn(
            "peer thin-scrollbar relative min-h-0 flex-1 overflow-auto outline-hidden",
            className,
          )}
        >
          <div ref={contentRef} className={cn("min-h-full", contentClassName)} style={{ zoom: scale } as CSSProperties}>
            {children}
          </div>
        </div>
        <FocusRing className="peer-focus-visible:block" />
      </div>
    </div>
  );
}
