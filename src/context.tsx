"use client";

import { createContext, type ReactNode, useContext, useMemo } from "react";
import { type DocumentPreviewMessages, formatMessage, resolveMessages } from "./i18n";
import type { DocumentPreviewFrame, DocumentViewerKind } from "./lib/document-kind";

export type DocumentFetcher = (url: string, init?: RequestInit) => Promise<Response>;

/** "auto" follows the page (`.dark`, `data-theme`, `color-scheme`, background), then the system. */
export type DocumentPreviewTheme = "auto" | "light" | "dark" | "system";

export type DocumentRendererFile = {
  /** URL after `resolveUrl`. */
  url: string;
  name: string;
  extension: string;
  contentType?: string | null;
  sizeBytes?: number | null;
  /** Built-in kind; "unsupported" when the library cannot show the file by itself. */
  kind: DocumentViewerKind;
};

/** A viewer supplied by the app, for new formats or to replace a built-in one. */
export type DocumentRenderer = {
  match: (file: DocumentRendererFile) => boolean;
  /** `buffer` holds the bytes downloaded with `fetcher`, unless `fetchContent` is false. */
  render: (file: DocumentRendererFile & { buffer: ArrayBuffer | null }) => ReactNode;
  /** Set to false when the renderer loads the URL by itself (e.g. an iframe). Default: true. */
  fetchContent?: boolean;
  /** Dialog size; default: the frame of the built-in kind. */
  frame?: DocumentPreviewFrame;
};

export type DocumentPreviewConfig = {
  /** UI language: "en" (default), "vi", "ko", "ja". */
  locale?: string;
  /** Override any built-in message. */
  messages?: Partial<DocumentPreviewMessages>;
  /**
   * Downloads the file bytes for previews and for the download button. Default:
   * `fetch(url, { credentials: "include" })`. Pass your authenticated fetch (token refresh, headers...) here.
   */
  fetcher?: DocumentFetcher;
  /** Maps a stored path/URL to the URL the browser should load (e.g. prefix your API/file origin). */
  resolveUrl?: (url: string) => string | undefined;
  /**
   * Direct link for the download button (e.g. an endpoint that answers with `Content-Disposition: attachment`).
   * Default: the file is downloaded with `fetcher` and saved from memory.
   */
  getDownloadUrl?: (url: string) => string;
  /** URL of `@embedpdf/pdfium/pdfium.wasm` served by your app. Default: the PDF viewer's own default. */
  pdfWasmUrl?: string;
  /** Colour scheme of syntax highlighting, the PDF viewer and the prebuilt stylesheet. Default: "auto". */
  theme?: DocumentPreviewTheme;
  /** Encoding of text files that are not Unicode (`TextDecoder` label). Default: chosen from `locale`. */
  fallbackEncoding?: string;
  /** Custom viewers, checked in order before the built-in ones. */
  renderers?: DocumentRenderer[];
};

type ResolvedConfig = Omit<DocumentPreviewConfig, "messages"> & {
  fetcher: DocumentFetcher;
  resolveUrl: (url: string) => string | undefined;
  theme: DocumentPreviewTheme;
  renderers: DocumentRenderer[];
  t: (key: keyof DocumentPreviewMessages, values?: Record<string, string | number>) => string;
};

const defaultFetcher: DocumentFetcher = (url, init) => fetch(url, { credentials: "include", ...init });
const identity = (url: string) => url;
const NO_RENDERERS: DocumentRenderer[] = [];

const DocumentPreviewContext = createContext<DocumentPreviewConfig>({});

export function DocumentPreviewProvider({ children, ...config }: DocumentPreviewConfig & { children: ReactNode }) {
  const { locale, messages, fetcher, resolveUrl, getDownloadUrl, pdfWasmUrl, theme, fallbackEncoding, renderers } = config;
  const value = useMemo(
    () => ({ locale, messages, fetcher, resolveUrl, getDownloadUrl, pdfWasmUrl, theme, fallbackEncoding, renderers }),
    [locale, messages, fetcher, resolveUrl, getDownloadUrl, pdfWasmUrl, theme, fallbackEncoding, renderers],
  );
  return <DocumentPreviewContext.Provider value={value}>{children}</DocumentPreviewContext.Provider>;
}

export function useDocumentPreviewConfig(): ResolvedConfig {
  const config = useContext(DocumentPreviewContext);
  return useMemo(() => {
    const messages = resolveMessages(config.locale, config.messages);
    return {
      ...config,
      fetcher: config.fetcher ?? defaultFetcher,
      resolveUrl: config.resolveUrl ?? identity,
      theme: config.theme ?? "auto",
      renderers: config.renderers ?? NO_RENDERERS,
      t: (key, values) => formatMessage(messages[key] ?? String(key), values),
    };
  }, [config]);
}
