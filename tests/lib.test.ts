import assert from "node:assert/strict";
import { test } from "vitest";
import { fitImageScale, rotatedSize, stepImageZoom } from "../src/lib/image-zoom";
import { replaceOfficeSymbols } from "../src/lib/office-symbols";
import { prepareWorkbookCells, isLegacySpreadsheet } from "../src/lib/spreadsheet-preview";
import { isDarkColor } from "../src/lib/theme";

test("images fit the stage without being enlarged, also when rotated", () => {
  assert.equal(fitImageScale({ width: 2000, height: 1000 }, { width: 1000, height: 1000 }), 0.5);
  assert.equal(fitImageScale({ width: 100, height: 100 }, { width: 1000, height: 1000 }), 1);
  assert.deepEqual(rotatedSize({ width: 3, height: 2 }, 90), { width: 2, height: 3 });
  assert.equal(stepImageZoom(0.37, 1), 0.5);
  assert.equal(stepImageZoom(0.05, -1), 0.05);
});

test("Symbol/Wingdings bullets become regular characters", () => {
  assert.equal(replaceOfficeSymbols("\uf0b7 a \uf0fc"), "• a ✓");
});

test("spreadsheets are recognised by content, not by name", () => {
  assert.equal(isLegacySpreadsheet(new Uint8Array([0x50, 0x4b, 3, 4]).buffer), false);
  assert.equal(isLegacySpreadsheet(new Uint8Array([0xd0, 0xcf, 0x11, 0xe0]).buffer), true);
  assert.equal(isLegacySpreadsheet(new ArrayBuffer(0)), true);
});

test("numbers and dates are right-aligned unless the file says otherwise", () => {
  const shared = { alignment: { vertical: "top" } } as { alignment: { vertical?: string; horizontal?: string } };
  const cells = [
    { value: 5, style: shared },
    { value: "5", style: shared },
    { value: { formula: "A1", result: 2 }, style: {} as typeof shared },
    { value: true, style: {} as typeof shared },
    { value: 7, style: { alignment: { horizontal: "left" } } },
  ];
  prepareWorkbookCells({
    eachSheet: (onSheet: (sheet: unknown) => void) =>
      onSheet({ eachRow: (onRow: (row: unknown) => void) => onRow({ eachCell: (onCell: (cell: unknown) => void) => cells.forEach(onCell) }) }),
  });
  assert.deepEqual(cells.map((cell) => cell.style.alignment?.horizontal), ["right", undefined, "right", "center", "left"]);
  assert.equal(cells[2].value, 2, "formula cells use their result, so the number format applies");
  assert.deepEqual(cells[0].style.alignment, { vertical: "top", horizontal: "right" });
});

test("page colours in any CSS syntax are classified as dark or light", () => {
  for (const dark of ["rgb(11, 15, 20)", "oklch(0.21 0.03 260)", "lab(8% 0 0)", "color(srgb 0.1 0.1 0.1)"]) assert.equal(isDarkColor(dark), true, dark);
  for (const light of ["rgb(255, 255, 255)", "oklch(98% 0 0)", "lch(97 0 0)"]) assert.equal(isDarkColor(light), false, light);
  for (const unknown of ["rgba(0, 0, 0, 0)", "transparent", ""]) assert.equal(isDarkColor(unknown), null, unknown);
});
