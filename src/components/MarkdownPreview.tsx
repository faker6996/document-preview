"use client";

import { useEffect, useState } from "react";
import { openExternalLinksInNewTab, sanitizeElement } from "../lib/sanitize";
import { CodeDocumentPreview } from "./CodeDocumentPreview";
import { ContentShell } from "./ContentShell";
import { ViewerLoading } from "./ViewerLoading";
import { type ViewMode, ViewModeToggle } from "./ViewModeToggle";

function toSafeHtml(html: string): string {
  const { body } = new DOMParser().parseFromString(`<body>${html}</body>`, "text/html");
  // Unlike HTML files, Markdown is rendered in the page itself: raw HTML must not restyle the app.
  sanitizeElement(body, { isolateFromPage: true });
  openExternalLinksInNewTab(body);
  return body.innerHTML;
}

export function MarkdownPreview({ text, onRenderError }: { text: string; onRenderError?: () => void }) {
  const [mode, setMode] = useState<ViewMode>("rendered");
  const [result, setResult] = useState<{ text: string; html: string } | null>(null);

  useEffect(() => {
    let cancelled = false;
    void import("marked")
      .then(({ marked }) => {
        if (!cancelled) setResult({ text, html: toSafeHtml(marked.parse(text, { gfm: true, async: false })) });
      })
      .catch(() => {
        if (cancelled) return;
        // The source is still readable.
        setMode("source");
        onRenderError?.();
      });
    return () => {
      cancelled = true;
    };
  }, [onRenderError, text]);

  return (
    <ContentShell key={mode} contentClassName={mode === "source" ? "grid" : undefined} toolbarStart={<ViewModeToggle mode={mode} onChange={setMode} />}>
      {mode === "source" ? (
        <CodeDocumentPreview value={text} extension="md" />
      ) : result?.text === text ? (
        <article className="doc-markdown mx-auto w-full max-w-3xl px-6 py-7 text-sm leading-7 text-foreground select-text">
          <style>{MARKDOWN_CSS}</style>
          <div dangerouslySetInnerHTML={{ __html: result.html }} />
        </article>
      ) : (
        <ViewerLoading kind="markdown" />
      )}
    </ContentShell>
  );
}

const MARKDOWN_CSS = `
.doc-markdown h1, .doc-markdown h2, .doc-markdown h3, .doc-markdown h4, .doc-markdown h5, .doc-markdown h6 {
  font-weight: 600;
  line-height: 1.3;
  margin-top: 1.5em;
  margin-bottom: 0.6em;
}
.doc-markdown h1 { font-size: 1.75rem; padding-bottom: 0.35em; border-bottom: 1px solid color-mix(in srgb, currentColor 14%, transparent); }
.doc-markdown h2 { font-size: 1.35rem; padding-bottom: 0.25em; border-bottom: 1px solid color-mix(in srgb, currentColor 12%, transparent); }
.doc-markdown h3 { font-size: 1.125rem; }
.doc-markdown h4 { font-size: 1rem; }
.doc-markdown :first-child { margin-top: 0; }
.doc-markdown p { margin: 0.75em 0; }
.doc-markdown ul, .doc-markdown ol { margin: 0.75em 0; padding-left: 1.6em; }
.doc-markdown ul { list-style-type: disc; }
.doc-markdown ol { list-style-type: decimal; }
.doc-markdown li { margin: 0.25em 0; }
.doc-markdown blockquote {
  margin: 1em 0;
  padding: 0.25em 1em;
  border-left: 3px solid color-mix(in srgb, currentColor 25%, transparent);
  opacity: 0.85;
}
.doc-markdown code {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.875em;
  padding: 0.15em 0.35em;
  border-radius: 0.25rem;
  background: color-mix(in srgb, currentColor 8%, transparent);
}
.doc-markdown pre {
  margin: 1em 0;
  padding: 0.9rem 1.1rem;
  overflow-x: auto;
  border-radius: 0.5rem;
  background: color-mix(in srgb, currentColor 6%, transparent);
  border: 1px solid color-mix(in srgb, currentColor 12%, transparent);
}
.doc-markdown pre code { background: transparent; padding: 0; font-size: 0.82rem; line-height: 1.6; }
.doc-markdown table {
  width: 100%;
  border-collapse: collapse;
  margin: 1em 0;
  font-size: 0.875rem;
  display: block;
  overflow-x: auto;
}
.doc-markdown th, .doc-markdown td {
  border: 1px solid color-mix(in srgb, currentColor 16%, transparent);
  padding: 0.45rem 0.75rem;
  text-align: left;
}
.doc-markdown [align="right"] { text-align: right; }
.doc-markdown [align="center"] { text-align: center; }
.doc-markdown li:has(> input[type="checkbox"]) { list-style: none; margin-left: -1.4em; }
.doc-markdown th {
  font-weight: 600;
  background: color-mix(in srgb, currentColor 6%, transparent);
}
.doc-markdown hr {
  border: 0;
  border-top: 1px solid color-mix(in srgb, currentColor 15%, transparent);
  margin: 1.5em 0;
}
.doc-markdown a { text-decoration: underline; text-underline-offset: 2px; }
.doc-markdown img { max-width: 100%; height: auto; border-radius: 0.5rem; margin: 0.75em 0; }
.doc-markdown input[type="checkbox"] { margin-right: 0.45em; pointer-events: none; }
`;
