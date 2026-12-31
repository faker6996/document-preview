import { useCallback, useEffect, useState } from "react";
import type { DocumentFetcher } from "../context";
import { INLINE_URL_RE } from "../lib/download";
import { useLatest } from "./useLatest";

export type DocumentSource =
  | { status: "idle" }
  /** `percent` is null while the size is unknown. */
  | { status: "loading"; percent: number | null }
  | { status: "error"; httpStatus?: number }
  | { status: "ready"; buffer: ArrayBuffer };

type KeyedSource = { key: string; source: DocumentSource };

const IDLE: DocumentSource = { status: "idle" };
const LOADING: DocumentSource = { status: "loading", percent: null };

/** Reads the body while reporting whole percents, when the server declares a usable size. */
async function readBody(response: Response, onProgress: (percent: number) => void): Promise<ArrayBuffer> {
  const total = Number(response.headers?.get("Content-Length") ?? 0);
  // With compression Content-Length counts compressed bytes, but the stream yields decompressed ones.
  const compressed = Boolean(response.headers?.get("Content-Encoding"));
  if (!response.body?.getReader || !(total > 0) || compressed) return response.arrayBuffer();

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let received = 0;
  let lastPercent = -1;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    received += value.byteLength;
    const percent = Math.floor((received / total) * 100);
    if (percent !== lastPercent && percent <= 100) {
      lastPercent = percent;
      onProgress(percent);
    }
  }
  const bytes = new Uint8Array(received);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes.buffer;
}

/** Downloads the file; aborts when the URL changes or the viewer closes. */
export function useDocumentSource(url: string, enabled: boolean, fetcher: DocumentFetcher) {
  const [attempt, setAttempt] = useState(0);
  const [current, setCurrent] = useState<KeyedSource | null>(null);
  const latestFetcher = useLatest(fetcher);
  const key = `${attempt}:${url}`;

  useEffect(() => {
    if (!enabled || !url) return;
    const controller = new AbortController();
    const publish = (source: DocumentSource) => {
      if (!controller.signal.aborted) setCurrent({ key, source });
    };
    const load = async () => {
      try {
        const init = { method: "GET", signal: controller.signal };
        const response = INLINE_URL_RE.test(url) ? await fetch(url, init) : await latestFetcher.current(url, init);
        if (!response.ok) return publish({ status: "error", httpStatus: response.status });
        const buffer = await readBody(response, (percent) => publish({ status: "loading", percent }));
        publish({ status: "ready", buffer });
      } catch {
        publish({ status: "error" });
      }
    };
    void load();
    return () => controller.abort();
  }, [enabled, key, latestFetcher, url]);

  const reload = useCallback(() => setAttempt((value) => value + 1), []);
  const source = !enabled || !url ? IDLE : current?.key === key ? current.source : LOADING;
  return { source, reload };
}
