import type { DocumentPreviewTheme } from "../context";

export type ResolvedTheme = "light" | "dark";

/** Whether an opaque CSS colour is dark; null for transparent or unknown syntax. */
export function isDarkColor(color: string): boolean | null {
  const match = /^([a-z]+)\(\s*(.+?)\s*\)$/i.exec(color.trim());
  if (!match) return null;
  const [, fn, body] = match;
  const parts = body.split(/[\s,/]+/).filter(Boolean);
  const value = (part: string | undefined, percentScale: number) =>
    part?.endsWith("%") ? (Number.parseFloat(part) / 100) * percentScale : Number.parseFloat(part ?? "");
  const isColorFn = fn === "color";
  const channels = isColorFn ? parts.slice(1) : parts;
  if (channels.length > 3 && value(channels[3], 1) < 0.5) return null;

  if (fn === "rgb" || fn === "rgba" || isColorFn) {
    const scale = isColorFn ? 1 : 255;
    const [r, g, b] = channels.map((part) => value(part, scale) / scale);
    if ([r, g, b].some(Number.isNaN)) return null;
    return 0.2126 * r + 0.7152 * g + 0.0722 * b < 0.45;
  }
  if (fn === "oklch" || fn === "oklab") return value(channels[0], 1) < 0.55;
  if (fn === "lab" || fn === "lch") return value(channels[0], 100) < 50;
  return null;
}

function systemTheme(): ResolvedTheme {
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function pageTheme(): ResolvedTheme {
  const elements = [document.documentElement, document.body].filter(Boolean);
  for (const el of elements) {
    const declared = el.dataset.theme ?? el.dataset.mode ?? "";
    if (el.classList.contains("dark") || /dark/i.test(declared)) return "dark";
    if (el.classList.contains("light") || /light/i.test(declared)) return "light";
  }
  const scheme = getComputedStyle(document.documentElement).colorScheme;
  if (scheme === "dark" || scheme === "light") return scheme;
  for (const el of elements.reverse()) {
    const dark = isDarkColor(getComputedStyle(el).backgroundColor);
    if (dark !== null) return dark ? "dark" : "light";
  }
  return systemTheme();
}

export function resolveTheme(theme: DocumentPreviewTheme): ResolvedTheme {
  if (theme === "light" || theme === "dark") return theme;
  return theme === "system" ? systemTheme() : pageTheme();
}

/** Calls back when the page or the system may have switched theme. */
export function subscribeToTheme(callback: () => void): () => void {
  const observer = new MutationObserver(callback);
  const options = { attributes: true, attributeFilter: ["class", "style", "data-theme", "data-mode"] };
  observer.observe(document.documentElement, options);
  if (document.body) observer.observe(document.body, options);
  const media = window.matchMedia?.("(prefers-color-scheme: dark)");
  media?.addEventListener?.("change", callback);
  return () => {
    observer.disconnect();
    media?.removeEventListener?.("change", callback);
  };
}
