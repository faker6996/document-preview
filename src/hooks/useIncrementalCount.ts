import { useCallback, useEffect, useState } from "react";

/** Renders long lists in steps: more items appear when the sentinel element scrolls near the viewport. */
export function useIncrementalCount(total: number, step: number, resetKey: string) {
  const [state, setState] = useState({ key: resetKey, count: step });
  const [sentinel, setSentinel] = useState<Element | null>(null);
  const count = Math.min(total, state.key === resetKey ? state.count : step);

  const showMore = useCallback(() => {
    setState((prev) => ({ key: resetKey, count: (prev.key === resetKey ? prev.count : step) + step }));
  }, [resetKey, step]);

  useEffect(() => {
    if (!sentinel || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && showMore(), {
      // rootMargin only applies to the observer's own root, so name the scrolling element.
      root: sentinel.closest(".thin-scrollbar"),
      rootMargin: "800px",
    });
    observer.observe(sentinel);
    return () => observer.disconnect();
    // `count`: observe again after each step, in case the sentinel is still in view.
  }, [count, sentinel, showMore]);

  return { count, hasMore: count < total, showMore, sentinelRef: setSentinel };
}
