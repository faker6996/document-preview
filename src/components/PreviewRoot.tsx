"use client";

import type { ReactNode } from "react";
import { useResolvedTheme } from "../hooks/useResolvedTheme";
import { ACTIVE_HIGHLIGHT, MATCH_HIGHLIGHT } from "../hooks/useTextSearch";

/** Scope for the library's own CSS. `display: contents` keeps it out of the app's layout. */
export function PreviewRoot({ children }: { children: ReactNode }) {
  const theme = useResolvedTheme();
  return (
    <div className="udp-root" data-udp-theme={theme} style={{ display: "contents" }}>
      <style>{PREVIEW_CSS}</style>
      {children}
    </div>
  );
}

const PREVIEW_CSS = `
.udp-root .thin-scrollbar { scrollbar-width: thin; scrollbar-color: color-mix(in srgb, currentColor 28%, transparent) transparent; }
::highlight(${MATCH_HIGHLIGHT}) { background-color: #fde68a; color: #1f2937; }
::highlight(${ACTIVE_HIGHLIGHT}) { background-color: #f97316; color: #ffffff; }
@keyframes udp-pulse { 50% { opacity: 0.55; } }
@keyframes udp-fade-in { from { opacity: 0; } }
@keyframes udp-panel-in { from { opacity: 0; transform: translateY(8px) scale(0.985); } }
.udp-skeleton { animation: udp-pulse 1.6s ease-in-out infinite; }
.udp-overlay { animation: udp-fade-in 160ms ease-out; transition: opacity 140ms ease-in; }
.udp-panel { animation: udp-panel-in 200ms cubic-bezier(0.22, 1, 0.36, 1); transition: opacity 140ms ease-in, transform 140ms ease-in; }
.udp-closing .udp-overlay { opacity: 0; }
.udp-closing .udp-panel { opacity: 0; transform: translateY(4px) scale(0.99); }
@media (prefers-reduced-motion: reduce) {
  .udp-skeleton, .udp-overlay, .udp-panel { animation: none; transition: none; }
}
`;
