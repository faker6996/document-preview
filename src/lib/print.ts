const PRINT_CSS = `
html, body { margin: 0; background: #ffffff; color: #111827; }
body { font-family: system-ui, -apple-system, sans-serif; font-size: 12px; line-height: 1.6; print-color-adjust: exact; -webkit-print-color-adjust: exact; }
pre { white-space: pre-wrap !important; overflow-wrap: anywhere; font-family: ui-monospace, Menlo, Consolas, monospace; }
table { border-collapse: collapse; }
td, th { border: 1px solid #d1d5db; padding: 4px 8px; text-align: left; vertical-align: top; }
[data-print-hidden] { display: none !important; }
.docx-preview-wrapper { display: block !important; padding: 0 !important; background: none !important; }
.docx-preview-wrapper > section.docx-preview { box-shadow: none !important; margin: 0 auto !important; break-after: page; }
@page { margin: 12mm; }
`;

function escapeHtml(value: string): string {
  return value.replace(/[&<>"]/g, (character) => `&#${character.charCodeAt(0)};`);
}

/** Prints already sanitized HTML from a script-less iframe, so the app around the viewer is not printed. */
export function printHtml(bodyHtml: string, title: string, { pageMargin }: { pageMargin?: string } = {}): void {
  const frame = document.createElement("iframe");
  // No allow-scripts: the document can be printed but cannot run anything.
  frame.setAttribute("sandbox", "allow-same-origin allow-modals");
  frame.setAttribute("aria-hidden", "true");
  frame.tabIndex = -1;
  Object.assign(frame.style, { position: "fixed", right: "0", bottom: "0", width: "0", height: "0", border: "0" });
  // Paper is white: print code with the light palette.
  const lightHtml = bodyHtml.replaceAll(`data-code-theme="dark"`, `data-code-theme="light"`);
  const pageCss = pageMargin ? `@page { margin: ${pageMargin}; }` : "";
  frame.srcdoc = `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(title)}</title><style>${PRINT_CSS}${pageCss}</style></head><body>${lightHtml}</body></html>`;

  const cleanUp = () => window.setTimeout(() => frame.remove(), 500);
  // Some browsers never fire `afterprint`; the dialog has long read the document by then.
  window.setTimeout(() => frame.remove(), 120_000);
  frame.addEventListener("load", () => {
    const target = frame.contentWindow;
    if (!target) return cleanUp();
    target.addEventListener("afterprint", cleanUp, { once: true });
    target.focus();
    target.print();
  });
  document.body.appendChild(frame);
}
