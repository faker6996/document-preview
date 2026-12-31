"use client";

import { useEffect, useMemo, useState } from "react";
import { useResolvedTheme } from "../hooks/useResolvedTheme";
import { loadPrismGrammar, resolvePrismLanguage } from "../lib/code-language";

/** Highlighting runs on the main thread and multiplies DOM nodes; larger files stay plain text. */
const MAX_HIGHLIGHT_CHARS = 400_000;

function formatCodeText(value: string, extension?: string | null) {
  const ext = String(extension || "").trim().replace(/^\./, "").toLowerCase();
  if (ext === "json" && value.length <= MAX_HIGHLIGHT_CHARS) {
    try {
      return JSON.stringify(JSON.parse(value), null, 2);
    } catch {
      return value;
    }
  }
  return value;
}

export function CodeDocumentPreview({ value, extension }: { value: string; extension?: string | null }) {
  const theme = useResolvedTheme();
  const formatted = useMemo(() => formatCodeText(value, extension), [extension, value]);
  const language = useMemo(() => resolvePrismLanguage(extension), [extension]);
  // One text node instead of an element per line keeps very long files responsive.
  const lineNumbers = useMemo(() => {
    const count = formatted.split("\n").length;
    return Array.from({ length: count }, (_, index) => index + 1).join("\n");
  }, [formatted]);
  const [highlighted, setHighlighted] = useState<{ source: string; html: string } | null>(null);

  useEffect(() => {
    if (!language || formatted.length > MAX_HIGHLIGHT_CHARS) return;
    let cancelled = false;
    void loadPrismGrammar(language)
      .then((loaded) => {
        if (!loaded || cancelled) return;
        setHighlighted({ source: formatted, html: loaded.Prism.highlight(formatted, loaded.grammar, language) });
      })
      .catch(() => {
        // Plain text is already on screen.
      });
    return () => {
      cancelled = true;
    };
  }, [formatted, language]);

  const preClass = "m-0 flex-1 whitespace-pre px-5 py-4 font-mono text-[13px] leading-6 text-foreground select-text";
  return (
    <div className="doc-code-preview grid min-h-full bg-card font-mono text-[13px] leading-6 text-foreground" data-code-theme={theme}>
      <style>{CODE_PREVIEW_CSS}</style>
      <div className="flex min-w-max">
        <pre
          aria-hidden="true"
          data-print-hidden=""
          data-search-ignore=""
          className="sticky left-0 z-[1] m-0 shrink-0 select-none border-r border-border/50 bg-card px-3 py-4 text-right font-mono text-xs leading-6 text-muted-foreground/70 tabular-nums"
        >
          {lineNumbers}
        </pre>
        {highlighted?.source === formatted ? (
          <pre className={preClass} dangerouslySetInnerHTML={{ __html: highlighted.html }} />
        ) : (
          <pre className={preClass}>{formatted}</pre>
        )}
      </div>
    </div>
  );
}

const TOKEN_GROUPS: Array<{ tokens: string[]; light: string; dark: string; extra?: string }> = [
  { tokens: ["comment", "prolog", "doctype", "cdata"], light: "#64748b", dark: "#94a3b8", extra: "font-style: italic;" },
  { tokens: ["punctuation"], light: "#64748b", dark: "#94a3b8" },
  { tokens: ["property", "tag", "boolean", "number", "constant", "symbol", "deleted"], light: "#b91c1c", dark: "#fca5a5" },
  { tokens: ["selector", "attr-name", "string", "char", "builtin", "inserted"], light: "#15803d", dark: "#86efac" },
  { tokens: ["operator", "entity", "url"], light: "#a16207", dark: "#fcd34d" },
  { tokens: ["atrule", "attr-value", "keyword"], light: "#1d4ed8", dark: "#93c5fd" },
  { tokens: ["function", "class-name"], light: "#7e22ce", dark: "#d8b4fe" },
  { tokens: ["regex", "important", "variable"], light: "#c2410c", dark: "#fdba74" },
];

const CODE_PREVIEW_CSS = [
  ...TOKEN_GROUPS.flatMap(({ tokens, light, dark, extra = "" }) => {
    const selector = (theme: string) => tokens.map((token) => `.doc-code-preview[data-code-theme="${theme}"] .token.${token}`).join(",");
    return [`${selector("light")} { color: ${light}; ${extra} }`, `${selector("dark")} { color: ${dark}; ${extra} }`];
  }),
  ".doc-code-preview .token.bold { font-weight: 600; }",
  ".doc-code-preview .token.italic { font-style: italic; }",
].join("\n");
