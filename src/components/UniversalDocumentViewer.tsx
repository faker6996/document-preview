"use client";

import { lazy, Suspense } from "react";
import {
  getDocumentPreviewFrame,
  resolveDocumentExtension,
  resolveDocumentViewerKind,
} from "../lib/document-kind";
import type { UniversalDocumentViewerProps } from "./DocumentViewer";

const DocumentViewer = lazy(() => import("./DocumentViewer").then((module) => ({ default: module.DocumentViewer })));

/** Reserves the final size while the viewer's code loads, so the page does not jump. */
function ViewerPlaceholder({ fileName, fileExt, contentType, embedded, fillParent, presentation }: UniversalDocumentViewerProps) {
  if (fillParent) return <div style={{ flex: "1 1 0", minHeight: 0 }} />;
  if (presentation === "dialog") {
    const kind = resolveDocumentViewerKind(resolveDocumentExtension(fileName, fileExt, contentType), contentType);
    const { viewportHeight = "20rem" } = getDocumentPreviewFrame(kind);
    return <div style={{ height: `calc(${viewportHeight} + 3rem)`, minWidth: "min(32rem, calc(100vw - 2rem))" }} />;
  }
  return <div style={embedded ? { height: "min(58vh, 700px)", minHeight: 460 } : { height: "78vh", minHeight: 680 }} />;
}

/** Inline viewer. Its code is downloaded when it is first rendered, not when the package is imported. */
export function UniversalDocumentViewer(props: UniversalDocumentViewerProps) {
  return (
    <Suspense fallback={<ViewerPlaceholder {...props} />}>
      <DocumentViewer {...props} />
    </Suspense>
  );
}
