import { type DragEvent, StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  canPreviewDocumentFile,
  DocumentPreviewDialog,
  type DocumentPreviewFile,
  DocumentPreviewProvider,
} from "@underverse-ui/document-preview";
import { buildSamples, toPreviewFile } from "./samples";
import "./demo.css";

const REPOSITORY = "https://github.com/faker6996/document-preview";
const LOCALES = [
  ["en", "English"],
  ["vi", "Tiếng Việt"],
  ["ko", "한국어"],
  ["ja", "日本語"],
];
const extensionOf = (name: string) => name.split(".").pop()?.toUpperCase() ?? "";
const selectClass = "h-9 rounded-md border border-border bg-card px-2 text-sm focus-visible:outline-2 focus-visible:outline-ring";

function Demo() {
  const params = new URLSearchParams(window.location.search);
  const [locale, setLocale] = useState(params.get("locale") ?? "en");
  const [dark, setDark] = useState(params.get("theme") === "dark");
  const [files, setFiles] = useState<DocumentPreviewFile[]>([]);
  const [current, setCurrent] = useState<DocumentPreviewFile | null>(null);
  const [rejected, setRejected] = useState("");

  useEffect(() => {
    void buildSamples().then(setFiles);
  }, []);
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);

  const addFiles = (list: FileList | null) => {
    const added = Array.from(list ?? [], (file) => toPreviewFile(file, file.name));
    const supported = added.filter((file) => canPreviewDocumentFile(file.name, null, file.contentType));
    setRejected(added.filter((file) => !supported.includes(file)).map((file) => file.name).join(", "));
    if (!supported.length) return;
    setFiles((prev) => [...supported, ...prev]);
    setCurrent(supported[0]);
  };
  const handleDrop = (event: DragEvent) => {
    event.preventDefault();
    addFiles(event.dataTransfer.files);
  };

  return (
    <DocumentPreviewProvider locale={locale}>
      <main className="mx-auto max-w-3xl px-4 py-10 sm:py-16" onDragOver={(event) => event.preventDefault()} onDrop={handleDrop}>
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold text-balance">Document preview</h1>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">
              Open a sample or one of your own files. Everything stays in your browser.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <select aria-label="Language" value={locale} onChange={(event) => setLocale(event.target.value)} className={selectClass}>
              {LOCALES.map(([code, name]) => (
                <option key={code} value={code}>
                  {name}
                </option>
              ))}
            </select>
            <select aria-label="Theme" value={dark ? "dark" : "light"} onChange={(event) => setDark(event.target.value === "dark")} className={selectClass}>
              <option value="light">Light</option>
              <option value="dark">Dark</option>
            </select>
          </div>
        </header>

        <label className="mt-8 flex cursor-pointer flex-col items-center gap-1 rounded-lg border border-dashed border-border bg-card px-4 py-8 text-center transition-colors focus-within:outline-2 focus-within:outline-ring hover:border-primary">
          <span className="text-sm font-medium">Choose files or drop them here</span>
          <span className="text-xs text-muted-foreground">PDF, Office, CSV, Markdown, code, images, audio, video, ZIP</span>
          <input type="file" multiple className="sr-only" onChange={(event) => addFiles(event.target.files)} />
        </label>
        {rejected ? (
          <p role="alert" className="mt-2 text-sm text-destructive">
            No preview for: {rejected}
          </p>
        ) : null}

        <ul className="mt-6 divide-y divide-border overflow-hidden rounded-lg border border-border bg-card">
          {files.map((file) => (
            <li key={file.url}>
              <button
                type="button"
                onClick={() => setCurrent(file)}
                className="flex w-full items-center gap-4 px-4 py-3 text-left text-sm transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
              >
                <span className="w-10 shrink-0 text-xs font-medium text-muted-foreground">{extensionOf(file.name)}</span>
                <span className="min-w-0 flex-1 truncate font-medium">{file.name}</span>
              </button>
            </li>
          ))}
        </ul>
        <p className="mt-6 text-sm text-muted-foreground">
          Samples are fictional.{" "}
          <a href={REPOSITORY} className="text-foreground underline underline-offset-4">
            Source and documentation
          </a>
        </p>
      </main>
      <DocumentPreviewDialog file={current} files={files} onFileChange={setCurrent} onClose={() => setCurrent(null)} />
    </DocumentPreviewProvider>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Demo />
  </StrictMode>,
);
