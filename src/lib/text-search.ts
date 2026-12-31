export const MAX_SEARCH_MATCHES = 5000;

/** Start offsets of case-insensitive, non-overlapping matches. */
export function findTextMatches(text: string, query: string, limit = MAX_SEARCH_MATCHES): number[] {
  if (!query) return [];
  const lowerText = text.toLowerCase();
  // A few characters change length when lower-cased, which would shift every offset after them.
  const foldCase = lowerText.length === text.length;
  const haystack = foldCase ? lowerText : text;
  const needle = foldCase ? query.toLowerCase() : query;
  const matches: number[] = [];
  for (let at = haystack.indexOf(needle); at !== -1 && matches.length < limit; at = haystack.indexOf(needle, at + needle.length)) {
    matches.push(at);
  }
  return matches;
}

/** DOM ranges of every match below `root`; a match may span several inline elements. */
export function findTextRanges(root: Element, query: string): Range[] {
  if (!query) return [];
  const doc = root.ownerDocument;
  const walker = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (node) =>
      node.parentElement?.closest("style,script,[data-search-ignore]") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
  });
  const nodes: Text[] = [];
  const starts: number[] = [];
  let text = "";
  for (let node = walker.nextNode() as Text | null; node; node = walker.nextNode() as Text | null) {
    nodes.push(node);
    starts.push(text.length);
    text += node.data;
  }

  // Matches are ascending, so one forward-moving cursor finds every containing node.
  let cursor = 0;
  const locate = (offset: number) => {
    while (cursor < nodes.length - 1 && starts[cursor + 1] <= offset) cursor += 1;
    return { node: nodes[cursor], offset: offset - starts[cursor] };
  };
  return findTextMatches(text, query).map((start) => {
    const range = doc.createRange();
    const from = locate(start);
    range.setStart(from.node, from.offset);
    const to = locate(start + query.length - 1);
    range.setEnd(to.node, to.offset + 1);
    return range;
  });
}
