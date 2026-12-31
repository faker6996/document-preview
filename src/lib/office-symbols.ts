/**
 * Word stores bullets as private-use characters of the Symbol/Wingdings fonts, which most devices do
 * not have, so they show as empty boxes. Map the common ones to regular Unicode characters.
 */
const SYMBOL_CHARACTERS: Record<string, string> = {
  "\uf0b7": "•",
  "\uf0a7": "▪",
  "\uf06e": "■",
  "\uf06f": "□",
  "\uf071": "❑",
  "\uf072": "❒",
  "\uf075": "◆",
  "\uf076": "❖",
  "\uf077": "◆",
  "\uf0a8": "◻",
  "\uf0d8": "➢",
  "\uf0e0": "→",
  "\uf0e8": "➔",
  "\uf0f0": "⇨",
  "\uf0fb": "✗",
  "\uf0fc": "✓",
  "\uf0fd": "☒",
  "\uf0fe": "☑",
  "\uf02d": "−",
  "\uf0be": "—",
};
const SYMBOL_RE = /[\uf020-\uf0ff]/g;

export function replaceOfficeSymbols(text: string): string {
  return text.replace(SYMBOL_RE, (character) => SYMBOL_CHARACTERS[character] ?? character);
}

/** Applies {@link replaceOfficeSymbols} to rendered text and generated list styles. */
export function normalizeOfficeSymbols(root: Element): void {
  const walker = root.ownerDocument.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const value = node.nodeValue ?? "";
    const next = replaceOfficeSymbols(value);
    if (next !== value) node.nodeValue = next;
  }
}
