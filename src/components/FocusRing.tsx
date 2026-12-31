import { cn } from "../lib/cn";

/**
 * Keyboard focus ring for a pane, drawn above its content. An inset shadow on the pane itself is painted
 * below its children, so slides, zoomed images or opaque toolbars hide it. The inner line keeps the ring
 * visible on content of the same colour. The caller's class shows it, e.g. `peer-focus-visible:block`.
 */
export function FocusRing({ className }: { className: string }) {
  return <div aria-hidden="true" className={cn("pointer-events-none absolute inset-0 z-20 hidden border-2 border-ring ring-1 ring-inset ring-card", className)} />;
}
