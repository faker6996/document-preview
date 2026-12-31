import { type MouseEvent, useCallback, useState } from "react";
import { useDocumentPreviewConfig } from "../context";
import { clickDownloadLink, INLINE_URL_RE, isSameOrigin, saveBlob } from "../lib/download";
import { useLatest } from "./useLatest";
import { useTemporaryStatus } from "./useTemporaryStatus";

/**
 * Props for a download link. The file is fetched with the app's `fetcher` (so tokens are sent and
 * signed URLs stay untouched) and saved from memory. The browser handles the link by itself for
 * `getDownloadUrl`, blob URLs and same-origin media, which can be large and need no headers.
 */
export function useFileDownload({
  url,
  fileName,
  contentType,
  isMedia,
  buffer,
  onDownload,
}: {
  url: string;
  fileName: string;
  contentType?: string | null;
  isMedia: boolean;
  /** Bytes already in memory. */
  buffer: ArrayBuffer | null;
  onDownload?: () => void;
}) {
  const { fetcher, getDownloadUrl } = useDocumentPreviewConfig();
  const latestFetcher = useLatest(fetcher);
  const [busy, setBusy] = useState(false);
  const [failed, showFailed] = useTemporaryStatus<true>(5000);

  const onClick = useCallback(
    async (event: MouseEvent<HTMLAnchorElement>) => {
      onDownload?.();
      if (getDownloadUrl || INLINE_URL_RE.test(url) || (isMedia && isSameOrigin(url))) return;
      event.preventDefault();
      const type = contentType || "application/octet-stream";
      // A renderer may have transferred the buffer to a worker, which empties it.
      if (buffer?.byteLength) return saveBlob(new Blob([buffer], { type }), fileName);

      setBusy(true);
      try {
        const response = await latestFetcher.current(url, { method: "GET" });
        if (response.ok) saveBlob(await response.blob(), fileName);
        else showFailed(true);
      } catch {
        // Usually a missing CORS header: the browser can still open the link itself.
        clickDownloadLink(url, fileName, true);
      } finally {
        setBusy(false);
      }
    },
    [buffer, contentType, fileName, getDownloadUrl, isMedia, latestFetcher, onDownload, showFailed, url],
  );

  return {
    busy,
    failed: Boolean(failed),
    linkProps: { href: getDownloadUrl && !INLINE_URL_RE.test(url) ? getDownloadUrl(url) : url, download: fileName || true, onClick },
  };
}
