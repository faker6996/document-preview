import JSZip from "jszip";

const SPREADSHEET_NAMESPACE = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";

/** .xlsx files are ZIP archives ("PK"); anything else (BIFF .xls, HTML or CSV saved as .xls) needs converting. */
export function isLegacySpreadsheet(buffer: ArrayBuffer): boolean {
  const [first, second] = new Uint8Array(buffer, 0, Math.min(2, buffer.byteLength));
  return first !== 0x50 || second !== 0x4b;
}

type AlignableCell = {
  value: unknown;
  style?: { alignment?: { horizontal?: string } };
};
type AlignableWorkbook = {
  eachSheet(callback: (sheet: { eachRow(callback: (row: { eachCell(callback: (cell: AlignableCell) => void): void }) => void): void }) => void): void;
};

/**
 * Fills two gaps of the grid library: Excel's "General" alignment (numbers and dates right, booleans
 * centred, text left) and number formats of formula cells, which it only applies to plain values.
 */
export function prepareWorkbookCells<T>(workbook: T): T {
  (workbook as unknown as AlignableWorkbook).eachSheet((sheet) => {
    sheet.eachRow((row) => {
      row.eachCell((cell) => {
        const raw = cell.value;
        const value = raw && typeof raw === "object" && "result" in raw ? raw.result : raw;
        if (value !== raw && (typeof value === "number" || value instanceof Date)) cell.value = value;
        const alignment = cell.style?.alignment;
        if (alignment?.horizontal && alignment.horizontal !== "general") return;
        const horizontal =
          typeof value === "number" || value instanceof Date ? "right" : typeof value === "boolean" ? "center" : undefined;
        // Style objects are shared between cells: replace, never mutate.
        if (horizontal) cell.style = { ...cell.style, alignment: { ...alignment, horizontal } };
      });
    });
  });
  return workbook;
}

// ExcelJS matches literal element names and cannot read OpenXML's valid x: prefixes.
// Normalize only the preview copy; keep formulas, styles and the stored file intact.
export async function prepareSpreadsheetPreview(buffer: ArrayBuffer): Promise<ArrayBuffer> {
  const archive = await JSZip.loadAsync(buffer);
  let changed = false;
  for (const entry of Object.values(archive.files)) {
    if (entry.dir || !entry.name.startsWith("xl/") || !entry.name.endsWith(".xml")) continue;
    const xml = await entry.async("string");
    const document = new DOMParser().parseFromString(xml, "application/xml");
    if (document.querySelector("parsererror")) throw new Error("Invalid spreadsheet XML");
    const elements = Array.from(document.getElementsByTagNameNS(SPREADSHEET_NAMESPACE, "*"));
    if (!elements.some((element) => element.prefix)) continue;
    // Descendants first so replacing a parent retains its already-normalized children.
    for (const element of elements.reverse()) {
      const replacement = document.createElementNS(SPREADSHEET_NAMESPACE, element.localName);
      for (const attribute of Array.from(element.attributes)) {
        replacement.setAttributeNS(attribute.namespaceURI, attribute.name, attribute.value);
      }
      replacement.setAttributeNS("http://www.w3.org/2000/xmlns/", "xmlns", SPREADSHEET_NAMESPACE);
      while (element.firstChild) replacement.appendChild(element.firstChild);
      element.parentNode?.replaceChild(replacement, element);
    }
    archive.file(entry.name, new XMLSerializer().serializeToString(document));
    changed = true;
  }
  return changed ? archive.generateAsync({ type: "arraybuffer" }) : buffer;
}
