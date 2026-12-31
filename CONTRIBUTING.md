# Contributing

Requires Node.js 22.22 or newer.

```bash
npm install
npm run demo    # demo on the library source, with sample files
npm run check   # typecheck, lint, tests, build and export check: the same as CI
```

## Where things are

| Path | Content |
|---|---|
| `src/components/DocumentViewer.tsx` | Picks the viewer for a file; header, loading and error states |
| `src/components/ContentShell.tsx` | Search, zoom and print toolbar shared by Word, Markdown, code, text and CSV |
| `src/hooks` | Download, search, theme and focus logic |
| `src/lib` | Functions without React, each covered by a unit test |
| `src/i18n` | Interface texts; `pdf.ts` holds the PDF toolbar |
| `src/styles.css` | Source of the prebuilt stylesheet |
| `demo` | Demo site; its sample files are generated in the browser |

## Rules of thumb

- **Untrusted files.** HTML that comes from a file goes through `src/lib/sanitize.ts` before it reaches the page.
- **Lazy loading.** Import format libraries with `import()` inside their viewer. `src/index.ts` must stay small.
- **Text.** Every message exists in all four languages; a test compares the keys.
- **Styling.** Use the colour tokens listed in the README. Literal colours are only for document "paper".
- **Callbacks.** Apps pass inline functions. Read them through `useLatest` instead of listing them as effect
  dependencies.

## Adding a format

1. Add the extension and MIME type in `src/lib/document-kind.ts`, with a dialog size if it is a new kind.
2. Write the viewer in `src/components` and connect it in `DocumentViewer.tsx`.
3. Add a sample to `demo/src/samples.ts`, a test, and a row in the README table.

## Commits and releases

Commits follow [Conventional Commits](https://www.conventionalcommits.org). Every push to `main` that changes the
library is published to npm automatically: `feat:` releases a minor version, anything else a patch. See
[PUBLISHING.md](./PUBLISHING.md).
