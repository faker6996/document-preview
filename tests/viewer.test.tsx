// @vitest-environment jsdom
import assert from "node:assert/strict";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import JSZip from "jszip";
import { StrictMode, useState } from "react";
import { afterEach, beforeEach, test, vi } from "vitest";
import {
  DocumentPreviewDialog,
  type DocumentPreviewFile,
  DocumentPreviewProvider,
  type DocumentRenderer,
  UniversalDocumentViewer,
} from "../src/index";

const respond = (body: BodyInit, init?: ResponseInit) => vi.fn(async () => new Response(body, init));
const find = { timeout: 5000 };
/** Comparing nodes with assert.equal makes Node print the whole jsdom window when it fails. */
const assertFocused = (element: Element) =>
  assert.ok(document.activeElement === element, `focus is on ${document.activeElement?.outerHTML.slice(0, 120)}`);

beforeEach(() => {
  // jsdom has no layout: report every element as visible.
  vi.spyOn(Element.prototype, "getClientRects").mockReturnValue([{}] as unknown as DOMRectList);
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  Range.prototype.getBoundingClientRect ??= () => new DOMRect();
  URL.createObjectURL = vi.fn(() => "blob:test");
  URL.revokeObjectURL = vi.fn();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

test("text is fetched with the app's fetcher and reported through onLoad", async () => {
  const fetcher = respond("hello world");
  const onLoad = vi.fn();
  render(
    <DocumentPreviewProvider fetcher={fetcher} resolveUrl={(path) => `https://files.test${path}`}>
      <UniversalDocumentViewer fileUrl="/a.txt" fileName="a.txt" onLoad={onLoad} />
    </DocumentPreviewProvider>,
  );
  await screen.findByText("hello world", {}, find);
  assert.equal((fetcher.mock.calls as unknown as string[][])[0][0], "https://files.test/a.txt");
  await waitFor(() => assert.equal(onLoad.mock.calls.length, 1));
  assert.equal(onLoad.mock.calls[0][0].url, "/a.txt");
});

test("an inline fetcher does not download the file again on every render", async () => {
  const calls = vi.fn();
  const App = ({ tick }: { tick: number }) => (
    <DocumentPreviewProvider
      fetcher={async () => {
        calls();
        return new Response("body");
      }}
    >
      <UniversalDocumentViewer fileUrl="https://x.test/a.txt" fileName="a.txt" title={`t${tick}`} />
    </DocumentPreviewProvider>
  );
  const view = render(<App tick={0} />);
  await screen.findByText("body", {}, find);
  view.rerender(<App tick={1} />);
  view.rerender(<App tick={2} />);
  await screen.findByText("t2");
  assert.equal(calls.mock.calls.length, 1);
});

test("a failed load can be retried", async () => {
  let ok = false;
  const onError = vi.fn();
  const fetcher = async () => (ok ? new Response("recovered") : new Response("", { status: 503 }));
  render(
    <DocumentPreviewProvider fetcher={fetcher}>
      <UniversalDocumentViewer fileUrl="https://x.test/a.txt" fileName="a.txt" onError={onError} />
    </DocumentPreviewProvider>,
  );
  await screen.findByText(/503/, {}, find);
  await waitFor(() => assert.deepEqual(onError.mock.calls[0]?.[1], { reason: "http", status: 503 }));
  ok = true;
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  await screen.findByText("recovered", {}, find);
});

test("closing the viewer aborts the download", async () => {
  let signal: AbortSignal | null | undefined;
  const fetcher = (_url: string, init?: RequestInit) => {
    signal = init?.signal;
    return new Promise<Response>(() => {});
  };
  const view = render(
    <DocumentPreviewProvider fetcher={fetcher}>
      <UniversalDocumentViewer fileUrl="https://x.test/a.txt" fileName="a.txt" />
    </DocumentPreviewProvider>,
  );
  await waitFor(() => assert.ok(signal), find);
  view.unmount();
  assert.equal(signal?.aborted, true);
});

test("the download button uses the fetcher and leaves signed URLs untouched", async () => {
  const fetcher = respond("bytes");
  const onDownload = vi.fn();
  const url = "https://bucket.test/setup.exe?X-Amz-Signature=abc";
  render(
    <DocumentPreviewProvider fetcher={fetcher}>
      <UniversalDocumentViewer fileUrl={url} fileName="setup.exe" onDownload={onDownload} />
    </DocumentPreviewProvider>,
  );
  const [link] = await screen.findAllByRole("link", { name: "Download" }, find);
  assert.equal((link as HTMLAnchorElement).href, url);
  assert.equal(fetcher.mock.calls.length, 0);
  fireEvent.click(link);
  await waitFor(() => assert.equal(vi.mocked(URL.createObjectURL).mock.calls.length, 1));
  assert.equal((fetcher.mock.calls as unknown as string[][])[0][0], url);
  assert.equal(onDownload.mock.calls.length, 1);
});

test("getDownloadUrl gives the browser a direct link", async () => {
  const fetcher = respond("bytes");
  render(
    <DocumentPreviewProvider fetcher={fetcher} getDownloadUrl={(url) => `${url}?download=true`}>
      <UniversalDocumentViewer fileUrl="https://x.test/a.exe" fileName="a.exe" />
    </DocumentPreviewProvider>,
  );
  const [link] = await screen.findAllByRole("link", { name: "Download" }, find);
  assert.equal((link as HTMLAnchorElement).href, "https://x.test/a.exe?download=true");
  link.addEventListener("click", (event) => event.preventDefault());
  fireEvent.click(link);
  assert.equal(fetcher.mock.calls.length, 0);
});

test("Markdown cannot inject script links or page styles", async () => {
  const text = '# Title\n\n<a href="java&#9;script:alert(1)">bad</a> <a href="https://ok.test">ok</a>\n\n<div style="position:fixed" class="fixed">box</div>\n<style>body{display:none}</style>';
  render(
    <DocumentPreviewProvider fetcher={respond(text)}>
      <UniversalDocumentViewer fileUrl="https://x.test/a.md" fileName="a.md" />
    </DocumentPreviewProvider>,
  );
  await screen.findByRole("heading", { name: "Title" }, find);
  assert.equal(screen.getByText("bad").getAttribute("href"), null);
  assert.equal(screen.getByText("ok").getAttribute("target"), "_blank");
  assert.equal(screen.getByText("box").getAttribute("style"), null);
  assert.ok(!document.body.innerHTML.includes("body{display:none}"));
});

test("Word files lose script links and show real bullets", async () => {
  const w = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
  const rels = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
  const zip = new JSZip();
  zip.file(
    "[Content_Types].xml",
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/></Types>',
  );
  zip.file("_rels/.rels", `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="r1" Type="${rels}/officeDocument" Target="word/document.xml"/></Relationships>`);
  zip.file("word/_rels/document.xml.rels", `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="h1" Type="${rels}/hyperlink" Target="javascript:alert(1)" TargetMode="External"/><Relationship Id="n1" Type="${rels}/numbering" Target="numbering.xml"/></Relationships>`);
  zip.file("word/numbering.xml", `<w:numbering ${w}><w:abstractNum w:abstractNumId="0"><w:lvl w:ilvl="0"><w:numFmt w:val="bullet"/><w:lvlText w:val="\uf0b7"/></w:lvl></w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num></w:numbering>`);
  zip.file("word/document.xml", `<w:document ${w} xmlns:r="${rels}"><w:body><w:p><w:pPr><w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr></w:pPr><w:hyperlink r:id="h1"><w:r><w:t>click me</w:t></w:r></w:hyperlink></w:p></w:body></w:document>`);
  const onError = vi.fn();
  render(
    <DocumentPreviewProvider fetcher={respond(await zip.generateAsync({ type: "arraybuffer" }))}>
      <UniversalDocumentViewer fileUrl="https://x.test/a.docx" fileName="a.docx" onError={onError} />
    </DocumentPreviewProvider>,
  );
  const text = await screen.findByText("click me", {}, find);
  assert.equal(text.closest("a")?.getAttribute("href") ?? null, null);
  assert.ok(Array.from(document.querySelectorAll("style")).some((style) => style.textContent?.includes("•")));
  assert.equal(onError.mock.calls.length, 0);
});

test("ZIP archives open as a folder tree and preview their files", async () => {
  const zip = new JSZip();
  zip.file("docs/readme.txt", "inside the zip");
  zip.file("top.bin", "x");
  vi.stubGlobal("fetch", respond("inside the zip"));
  render(
    <DocumentPreviewProvider fetcher={respond(await zip.generateAsync({ type: "arraybuffer" }))}>
      <UniversalDocumentViewer fileUrl="https://x.test/a.zip" fileName="a.zip" />
    </DocumentPreviewProvider>,
  );
  const folder = await screen.findByRole("button", { name: "docs" }, find);
  fireEvent.click(folder);
  assert.ok(!screen.queryByText("readme.txt"));
  fireEvent.click(folder);
  fireEvent.click(screen.getByRole("button", { name: "readme.txt" }));
  await screen.findByText("inside the zip", {}, find);
  fireEvent.click(screen.getByRole("button", { name: "Back to archive" }));
  screen.getByText("top.bin");
  vi.unstubAllGlobals();
});

test("CSV rows can be filtered and long files render in steps", async () => {
  const csv = ["name,qty", ...Array.from({ length: 450 }, (_, i) => `item-${i},${i}`)].join("\n");
  render(
    <DocumentPreviewProvider fetcher={respond(csv)}>
      <UniversalDocumentViewer fileUrl="https://x.test/a.csv" fileName="a.csv" />
    </DocumentPreviewProvider>,
  );
  await screen.findByRole("columnheader", { name: "name" }, find);
  assert.equal(document.querySelectorAll("tbody tr").length, 200);
  fireEvent.click(screen.getByRole("button", { name: "Show more" }));
  assert.equal(document.querySelectorAll("tbody tr").length, 400);
  fireEvent.change(screen.getByRole("searchbox"), { target: { value: "item-449" } });
  await waitFor(() => assert.equal(document.querySelectorAll("tbody tr").length, 1));
});

test("Ctrl+F searches inside the document", async () => {
  render(
    <DocumentPreviewProvider fetcher={respond("one two one")}>
      <UniversalDocumentViewer fileUrl="https://x.test/a.txt" fileName="a.txt" />
    </DocumentPreviewProvider>,
  );
  fireEvent.keyDown(await screen.findByText("one two one", {}, find), { key: "f", ctrlKey: true });
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "ONE" } });
  await screen.findByText("1 / 2");
  fireEvent.keyDown(screen.getByRole("textbox"), { key: "Enter" });
  await screen.findByText("2 / 2");
});

test("app renderers handle new formats and replace built-in ones", async () => {
  const renderer: DocumentRenderer = {
    match: ({ extension }) => extension === "step",
    render: ({ name, buffer }) => <p>{`${name}: ${buffer?.byteLength} bytes`}</p>,
  };
  render(
    <DocumentPreviewProvider fetcher={respond("12345")} renderers={[renderer]}>
      <UniversalDocumentViewer fileUrl="https://x.test/part.step" fileName="part.step" />
    </DocumentPreviewProvider>,
  );
  await screen.findByText("part.step: 5 bytes", {}, find);
});

const FILES: DocumentPreviewFile[] = [
  { url: "https://x.test/1.doc", name: "1.doc" },
  { url: "https://x.test/2.doc", name: "2.doc" },
];

test("the dialog keeps focus when the parent re-renders with an inline onClose", async () => {
  let rerender = () => {};
  function App() {
    const [, setTick] = useState(0);
    rerender = () => setTick((tick) => tick + 1);
    return <DocumentPreviewDialog file={FILES[0]} onClose={() => {}} />;
  }
  render(<App />);
  const close = await screen.findByRole("button", { name: "Close" }, find);
  close.focus();
  act(() => rerender());
  assertFocused(close);
});

test("Tab stays inside the dialog and focus returns when it closes", async () => {
  function App() {
    const [file, setFile] = useState<DocumentPreviewFile | null>(null);
    return (
      <>
        <button type="button" onClick={() => setFile(FILES[0])}>open</button>
        <DocumentPreviewDialog file={file} onClose={() => setFile(null)} />
      </>
    );
  }
  render(<StrictMode><App /></StrictMode>);
  const opener = screen.getByRole("button", { name: "open" });
  opener.focus();
  fireEvent.click(opener);
  await screen.findByRole("button", { name: "Close" }, find);
  const dialog = screen.getByRole("dialog");
  act(() => (dialog.nextElementSibling as HTMLElement).focus());
  assert.ok(dialog.contains(document.activeElement));
  act(() => (dialog.previousElementSibling as HTMLElement).focus());
  assert.ok(dialog.contains(document.activeElement));
  fireEvent.keyDown(document.activeElement!, { key: "Escape" });
  assertFocused(opener);
  await waitFor(() => assert.ok(!screen.queryByRole("dialog")));
  assert.equal(document.body.style.overflow, "");
});

test("files can be browsed with buttons and arrow keys", async () => {
  function App() {
    const [file, setFile] = useState<DocumentPreviewFile | null>(FILES[0]);
    return <DocumentPreviewDialog file={file} files={FILES} onFileChange={setFile} onClose={() => setFile(null)} />;
  }
  render(<App />);
  await screen.findByText("1 / 2", {}, find);
  assert.equal((screen.getByRole("button", { name: "Previous file" }) as HTMLButtonElement).disabled, true);
  fireEvent.click(screen.getByRole("button", { name: "Next file" }));
  await screen.findByText("2 / 2");
  fireEvent.keyDown(screen.getByRole("dialog"), { key: "ArrowLeft" });
  await screen.findByText("1 / 2");
});
