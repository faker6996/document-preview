import { type RefObject, useEffect } from "react";

/**
 * Moves focus from the just-opened dialog to the document, so arrow keys and Ctrl+F work without a
 * click. Leaves focus alone when the user already moved it or the viewer is inline.
 */
export function useFocusInDialog(ref: RefObject<HTMLElement | null>, ready = true) {
  useEffect(() => {
    const target = ref.current;
    const dialog = target?.closest("[role='dialog']");
    if (!ready || !target || !dialog) return;
    if (document.activeElement !== dialog && document.activeElement !== document.body) return;
    target.focus({ preventScroll: true });
  }, [ready, ref]);
}
