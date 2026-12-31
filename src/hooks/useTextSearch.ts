import { type RefObject, useCallback, useEffect, useState } from "react";
import { findTextRanges } from "../lib/text-search";

export const MATCH_HIGHLIGHT = "udp-match";
export const ACTIVE_HIGHLIGHT = "udp-match-active";

function scrollRangeIntoView(range: Range, scroller: HTMLElement) {
  const rect = range.getBoundingClientRect();
  const view = scroller.getBoundingClientRect();
  if (rect.top < view.top || rect.bottom > view.bottom) {
    scroller.scrollTop += rect.top - view.top - view.height / 3;
  }
  if (rect.left < view.left || rect.right > view.right) {
    scroller.scrollLeft += rect.left - view.left - view.width / 3;
  }
}

/** Finds text in rendered DOM and paints matches with the CSS Custom Highlight API (no DOM changes). */
export function useTextSearch(contentRef: RefObject<HTMLElement | null>, scrollerRef: RefObject<HTMLElement | null>, query: string) {
  const [ranges, setRanges] = useState<Range[]>([]);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const content = contentRef.current;
    if (!content) return;
    let timer = 0;
    const search = (keepIndex: boolean) => {
      const next = findTextRanges(content, query);
      setRanges(next);
      setIndex((prev) => (keepIndex ? Math.min(prev, Math.max(0, next.length - 1)) : 0));
    };
    timer = window.setTimeout(() => search(false), query ? 120 : 0);
    if (!query) return () => window.clearTimeout(timer);
    // Highlighted code and Word pages replace their DOM after the first paint.
    const observer = new MutationObserver(() => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => search(true), 120);
    });
    observer.observe(content, { childList: true, subtree: true });
    return () => {
      window.clearTimeout(timer);
      observer.disconnect();
    };
  }, [contentRef, query]);

  useEffect(() => {
    const active = ranges[index];
    if (active && scrollerRef.current) scrollRangeIntoView(active, scrollerRef.current);
    const registry = typeof CSS !== "undefined" ? CSS.highlights : undefined;
    if (!registry || typeof Highlight === "undefined") {
      // Older browsers: select the current match instead.
      if (!active) return;
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(active);
      return;
    }
    if (!active) return;
    const activeHighlight = new Highlight(active);
    activeHighlight.priority = 1;
    registry.set(MATCH_HIGHLIGHT, new Highlight(...ranges));
    registry.set(ACTIVE_HIGHLIGHT, activeHighlight);
    return () => {
      registry.delete(MATCH_HIGHLIGHT);
      registry.delete(ACTIVE_HIGHLIGHT);
    };
  }, [index, ranges, scrollerRef]);

  const move = useCallback(
    (step: 1 | -1) => setIndex((prev) => (ranges.length ? (prev + step + ranges.length) % ranges.length : 0)),
    [ranges.length],
  );
  return { count: ranges.length, index, move };
}
