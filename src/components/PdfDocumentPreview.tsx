"use client";

import { type ComponentProps, lazy, Suspense, useCallback, useMemo } from "react";
import { useDocumentPreviewConfig } from "../context";
import { useResolvedTheme } from "../hooks/useResolvedTheme";
import { ViewerLoading } from "./ViewerLoading";

const EmbedPdfViewer = lazy(() => import("@embedpdf/react-pdf-viewer").then((module) => ({ default: module.PDFViewer })));

type PdfViewerProps = ComponentProps<typeof EmbedPdfViewer>;
type PdfRegistry = Parameters<NonNullable<PdfViewerProps["onReady"]>>[0];
type PdfI18n = {
  registerLocale: (locale: { code: string; name: string; translations: Record<string, unknown> }) => void;
  setLocale: (code: string) => void;
};

/** Languages shipped with the PDF viewer; Vietnamese and Korean are added from i18n/pdf.ts. */
const BUILTIN_LOCALES = ["en", "de", "es", "fr", "ja", "nl", "sv", "pt-BR", "zh-CN", "zh-TW"];

function builtinLocale(locale = "en"): string {
  const exact = BUILTIN_LOCALES.find((code) => code.toLowerCase() === locale.toLowerCase());
  if (exact) return exact;
  const language = locale.slice(0, 2).toLowerCase();
  return BUILTIN_LOCALES.find((code) => code.slice(0, 2) === language) ?? "en";
}

export function PdfDocumentPreview({ buffer, fileName }: { buffer: ArrayBuffer; fileName: string }) {
  const { locale, pdfWasmUrl } = useDocumentPreviewConfig();
  const theme = useResolvedTheme();
  const config = useMemo(
    () => ({
      ...(pdfWasmUrl ? { wasmUrl: pdfWasmUrl } : {}),
      fontFallback: null,
      fonts: { ui: null, signature: null },
      stamp: { libraries: [], manifests: [], defaultLibrary: false as const },
      documentManager: {
        // The engine may take ownership of the bytes; keep ours for the download button.
        initialDocuments: [{ buffer: buffer.slice(0), name: fileName }],
      },
      i18n: { defaultLocale: builtinLocale(locale) },
      tabBar: "never" as const,
      theme: { preference: theme },
    }),
    [buffer, fileName, locale, pdfWasmUrl, theme],
  );

  const handleReady = useCallback(
    (registry: PdfRegistry) => {
      const language = locale?.slice(0, 2).toLowerCase();
      if (language !== "vi" && language !== "ko") return;
      void import("../i18n/pdf")
        .then(({ PDF_LOCALES }) => {
          const i18n = registry.getPlugin("i18n")?.provides?.() as PdfI18n | undefined;
          i18n?.registerLocale(PDF_LOCALES[language]);
          i18n?.setLocale(language);
        })
        .catch(() => {
          // The viewer keeps its English labels.
        });
    },
    [locale],
  );

  return (
    <Suspense fallback={<ViewerLoading kind="pdf" />}>
      <EmbedPdfViewer
        // The viewer reads its configuration once.
        key={`${theme}:${locale ?? ""}`}
        className="h-full min-h-full w-full"
        config={config}
        onReady={handleReady}
        style={{ height: "100%", width: "100%" }}
      />
    </Suspense>
  );
}
