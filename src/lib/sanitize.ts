const ACTIVE_CONTENT_SELECTOR = "script,iframe,object,embed,frame,frameset,base,meta,link,form,noscript,template";
const ANIMATION_SELECTOR = "animate,set,animateTransform,animateMotion";
const URL_ATTRIBUTES = new Set(["href", "src", "xlink:href", "action", "formaction", "srcdoc"]);
const DANGEROUS_URL_RE = /^(?:javascript|vbscript|livescript):|^data:(?:text\/html|image\/svg\+xml|application\/xhtml\+xml|text\/xml|application\/xml)/i;
// Browsers drop tabs/newlines anywhere in a URL and control characters/spaces around it, so
// "java<TAB>script:" still runs. Compare without them.
// eslint-disable-next-line no-control-regex
const URL_IGNORED_CHARS_RE = /[\u0000-\u0020\u007f-\u00a0\u200b-\u200f\u2028\u2029\ufeff]/g;

export type SanitizeOptions = {
  /**
   * Also drop everything that can restyle or cover the host page: `<style>`, `style`, `id`, `name`
   * and class names (except `language-*`). Use it for untrusted HTML inserted outside an iframe.
   */
  isolateFromPage?: boolean;
};

/** `true` for javascript:, vbscript: and data:text/html-like URLs, including obfuscated spellings. */
export function isDangerousUrl(url: string | null | undefined): boolean {
  return DANGEROUS_URL_RE.test(String(url ?? "").replace(URL_IGNORED_CHARS_RE, ""));
}

function isolateElement(el: Element) {
  el.removeAttribute("style");
  el.removeAttribute("id");
  el.removeAttribute("name");
  const languages = Array.from(el.classList).filter((name) => /^language-[\w-]+$/.test(name));
  if (languages.length > 0) el.setAttribute("class", languages.join(" "));
  else el.removeAttribute("class");
}

/** In-place version of {@link stripActiveContent} for DOM already produced by a renderer. */
export function sanitizeElement(root: Element, { isolateFromPage = false }: SanitizeOptions = {}): void {
  root.querySelectorAll(ACTIVE_CONTENT_SELECTOR).forEach((el) => el.remove());
  // <animate attributeName="href" values="javascript:..."> rewrites a link after sanitizing.
  root.querySelectorAll(ANIMATION_SELECTOR).forEach((el) => {
    if (/href/i.test(el.getAttribute("attributeName") ?? "")) el.remove();
  });
  if (isolateFromPage) root.querySelectorAll("style").forEach((el) => el.remove());

  root.querySelectorAll("*").forEach((el) => {
    for (const attr of Array.from(el.attributes)) {
      const name = attr.name.toLowerCase();
      if (name.startsWith("on") || (URL_ATTRIBUTES.has(name) && isDangerousUrl(attr.value))) {
        el.removeAttribute(attr.name);
      }
    }
    if (isolateFromPage) isolateElement(el);
  });
}

/** Links to other sites open in a new tab instead of replacing the app. */
export function openExternalLinksInNewTab(root: Element): void {
  root.querySelectorAll("a[href]").forEach((anchor) => {
    if (!/^(?:https?:)?\/\//i.test(anchor.getAttribute("href") ?? "")) return;
    anchor.setAttribute("target", "_blank");
    anchor.setAttribute("rel", "noopener noreferrer");
  });
}

/**
 * Removes anything executable from layout HTML produced by a document renderer (e.g. slide
 * thumbnails, Markdown or sandboxed HTML previews): script-like elements, `on*` handlers and
 * javascript:/vbscript:/data:text/html URLs. Tags and styles are kept for fidelity unless
 * `isolateFromPage` is set. Returns "" outside the browser.
 */
export function stripActiveContent(html: string | null | undefined, options?: SanitizeOptions): string {
  const raw = html ?? "";
  if (!raw || typeof window === "undefined" || typeof DOMParser === "undefined") return "";

  const doc = new DOMParser().parseFromString(`<body>${raw}</body>`, "text/html");
  sanitizeElement(doc.body, options);
  return doc.body.innerHTML;
}
