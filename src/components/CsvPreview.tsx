"use client";

import { useDeferredValue, useMemo, useState } from "react";
import Papa from "papaparse";
import { useDocumentPreviewConfig } from "../context";
import { useIncrementalCount } from "../hooks/useIncrementalCount";
import { cn } from "../lib/cn";
import { ContentShell } from "./ContentShell";
import { FilterInput, ShowMore } from "./ListControls";
import { ViewerMessage } from "./ViewerMessage";

const ROW_STEP = 200;
const NUMBER_RE = /^[-+]?(?:\d{1,3}(?:[.,\s]\d{3})+|\d+)(?:[.,]\d+)?\s?%?$/;

/** Columns whose first rows hold only numbers, so the header and every cell line up on the right. */
function findNumericColumns(rows: string[][]): Set<number> {
  const numeric = new Map<number, boolean>();
  for (const row of rows.slice(0, 100)) {
    row.forEach((cell, index) => {
      if (cell.trim()) numeric.set(index, numeric.get(index) !== false && NUMBER_RE.test(cell.trim()));
    });
  }
  return new Set([...numeric].filter(([, isNumeric]) => isNumeric).map(([index]) => index));
}

export function CsvPreview({ text }: { text: string }) {
  const { t } = useDocumentPreviewConfig();
  const [query, setQuery] = useState("");
  const term = useDeferredValue(query.trim().toLowerCase());
  const { header, rows } = useMemo(() => {
    const [first, ...rest] = Papa.parse<string[]>(text, { skipEmptyLines: "greedy" }).data;
    return { header: first, rows: rest };
  }, [text]);
  const filtered = useMemo(
    () => (term ? rows.filter((row) => row.some((cell) => cell.toLowerCase().includes(term))) : rows),
    [rows, term],
  );
  const numericColumns = useMemo(() => findNumericColumns(rows), [rows]);
  const { count, hasMore, showMore, sentinelRef } = useIncrementalCount(filtered.length, ROW_STEP, term);

  if (!header) return <ViewerMessage message={t("noRows")} />;
  const numberFormat = new Intl.NumberFormat();
  return (
    <ContentShell
      searchable={false}
      toolbarStart={
        <>
          <FilterInput value={query} onChange={setQuery} label={t("filterRows")} />
          <span className="hidden whitespace-nowrap tabular-nums sm:inline" aria-live="polite">
            {t("rowsSummary", { shown: numberFormat.format(filtered.length), total: numberFormat.format(rows.length) })}
          </span>
        </>
      }
    >
      <table className="min-w-full border-separate border-spacing-0 text-sm">
        <thead>
          <tr>
            {header.map((cell, index) => (
              <th
                key={index}
                scope="col"
                className={cn(
                  "sticky top-0 z-10 max-w-80 border-b border-r border-border/60 bg-muted px-3 py-2 text-left align-top font-medium text-foreground",
                  numericColumns.has(index) && "text-right",
                )}
              >
                <span className="block whitespace-pre-wrap wrap-break-word">{cell}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {filtered.slice(0, count).map((row, rowIndex) => (
            <tr key={rowIndex} className="hover:bg-muted/40">
              {row.map((cell, cellIndex) => (
                <td
                  key={cellIndex}
                  className={cn(
                    "max-w-80 border-b border-r border-border/60 px-3 py-2 align-top text-foreground",
                    numericColumns.has(cellIndex) && "text-right tabular-nums",
                  )}
                >
                  <span className="block whitespace-pre-wrap wrap-break-word">{cell}</span>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length > 0 && filtered.length === 0 ? <div className="p-6 text-sm text-muted-foreground">{t("noMatchingRows")}</div> : null}
      {hasMore ? <ShowMore ref={sentinelRef} onClick={showMore} /> : null}
    </ContentShell>
  );
}
