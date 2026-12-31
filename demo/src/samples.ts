import JSZip from "jszip";
import type { DocumentPreviewFile } from "@underverse-ui/document-preview";

/** Fictional files generated in the browser, so the repository carries no binaries. */
type Sample = { name: string; type: string; build: () => Promise<BlobPart> | BlobPart };

const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const OFFICE = "http://schemas.openxmlformats.org";
const REL = `${OFFICE}/officeDocument/2006/relationships`;

const relationships = (...items: Array<[id: string, type: string, target: string]>) =>
  `${XML}<Relationships xmlns="${OFFICE}/package/2006/relationships">${items
    .map(([id, type, target]) => `<Relationship Id="${id}" Type="${REL}/${type}" Target="${target}"/>`)
    .join("")}</Relationships>`;
const contentTypes = (overrides: Record<string, string>) =>
  `${XML}<Types xmlns="${OFFICE}/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${Object.entries(
    overrides,
  )
    .map(([part, type]) => `<Override PartName="${part}" ContentType="application/vnd.openxmlformats-officedocument.${type}+xml"/>`)
    .join("")}</Types>`;
const zip = (files: Record<string, string | BlobPart>) => {
  const archive = new JSZip();
  for (const [path, content] of Object.entries(files)) archive.file(path, content as string);
  return archive.generateAsync({ type: "arraybuffer", compression: "DEFLATE" });
};

function docx() {
  const w = `xmlns:w="${OFFICE}/wordprocessingml/2006/main"`;
  const run = (text: string, props = "") => `<w:r><w:rPr>${props}</w:rPr><w:t xml:space="preserve">${text}</w:t></w:r>`;
  const paragraph = (text: string, props = "", runProps = "") => `<w:p><w:pPr>${props}<w:spacing w:after="160"/></w:pPr>${run(text, runProps)}</w:p>`;
  const heading = (text: string, size: number) => paragraph(text, "", `<w:b/><w:color w:val="1F4E79"/><w:sz w:val="${size}"/>`);
  const bullet = (text: string) => paragraph(text, '<w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr>');
  const cell = (text: string) => `<w:tc><w:tcPr><w:tcW w:w="3000" w:type="dxa"/></w:tcPr><w:p>${run(text)}</w:p></w:tc>`;
  const border = ["top", "left", "bottom", "right", "insideH", "insideV"].map((side) => `<w:${side} w:val="single" w:sz="4" w:color="9DB4CC"/>`).join("");
  const table = `<w:tbl><w:tblPr><w:tblBorders>${border}</w:tblBorders><w:tblCellMar><w:top w:w="60" w:type="dxa"/><w:left w:w="120" w:type="dxa"/><w:bottom w:w="60" w:type="dxa"/><w:right w:w="120" w:type="dxa"/></w:tblCellMar></w:tblPr>${[
    ["Owner", "Task", "Due"],
    ["Linh", "Prototype slide pane", "Nov 19"],
    ["Minh", "Icons for the status bar", "Nov 21"],
    ["Hana", "Release notes", "Nov 25"],
  ]
    .map((row) => `<w:tr>${row.map(cell).join("")}</w:tr>`)
    .join("")}</w:tbl>`;
  const body = [
    heading("Meeting notes: design review", 36),
    paragraph("Date: 12 November 2026. Attendees: Linh, Minh, Hana, Kenji."),
    heading("Decisions", 28),
    bullet("Ship the new onboarding flow behind a feature flag."),
    bullet("Use the dialog sizing rules for every document preview."),
    bullet("Run an accessibility pass before the beta."),
    heading("Action items", 28),
    table,
    paragraph(""),
    paragraph("All names and data in this document are fictional."),
    '<w:p><w:r><w:br w:type="page"/></w:r></w:p>',
    heading("Second page", 28),
    paragraph("Search for a word, zoom, or print this document from the toolbar."),
  ].join("");
  return zip({
    "[Content_Types].xml": contentTypes({
      "/word/document.xml": "wordprocessingml.document.main",
      "/word/numbering.xml": "wordprocessingml.numbering",
    }),
    "_rels/.rels": relationships(["r1", "officeDocument", "word/document.xml"]),
    "word/_rels/document.xml.rels": relationships(["r1", "numbering", "numbering.xml"]),
    "word/numbering.xml": `${XML}<w:numbering ${w}><w:abstractNum w:abstractNumId="0"><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="bullet"/><w:lvlText w:val="\uf0b7"/><w:pPr><w:ind w:left="720" w:hanging="360"/></w:pPr><w:rPr><w:rFonts w:ascii="Symbol" w:hAnsi="Symbol"/></w:rPr></w:lvl></w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num></w:numbering>`,
    "word/document.xml": `${XML}<w:document ${w}><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440"/></w:sectPr></w:body></w:document>`,
  });
}

function xlsx() {
  const teams: Array<[team: string, owner: string, ...quarters: number[]]> = [
    ["Engineering", "Linh", 182_000, 191_500, 204_300, 212_800],
    ["Design", "Minh", 64_200, 66_800, 70_100, 72_400],
    ["Marketing", "Hana", 91_500, 120_300, 98_700, 143_200],
    ["Sales", "Kenji", 120_800, 126_400, 131_900, 158_700],
    ["Success", "An", 48_300, 50_100, 52_600, 55_900],
    ["Operations", "Duc", 37_600, 38_900, 39_700, 41_200],
    ["Research", "Yuna", 55_400, 57_800, 61_200, 66_500],
    ["Legal", "Mai", 29_800, 30_400, 31_100, 33_600],
  ];
  const FIRST = 4;
  const last = FIRST + teams.length - 1;
  const text = (ref: string, value: string, style = 6) => `<c r="${ref}" s="${style}" t="inlineStr"><is><t>${value}</t></is></c>`;
  const number = (ref: string, value: number, style = 2) => `<c r="${ref}" s="${style}"><v>${value}</v></c>`;
  const formula = (ref: string, expression: string, value: number, style = 2) => `<c r="${ref}" s="${style}"><f>${expression}</f><v>${value}</v></c>`;
  const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
  const title = `<row r="1">${text("A1", "Acme Studio: operating budget 2026 (USD)", 3)}</row>`;
  const header = `<row r="3">${["Department", "Q1", "Q2", "Q3", "Q4", "Total", "Owner"].map((value, i) => text(`${"ABCDEFG"[i]}3`, value, 1)).join("")}</row>`;
  const rows = teams.map(([team, owner, ...quarters], i) => {
    const row = FIRST + i;
    return `<row r="${row}">${text(`A${row}`, team)}${quarters.map((value, q) => number(`${"BCDE"[q]}${row}`, value)).join("")}${formula(`F${row}`, `SUM(B${row}:E${row})`, sum(quarters))}${text(`G${row}`, owner)}</row>`;
  });
  const byQuarter = [0, 1, 2, 3].map((q) => sum(teams.map(([, , ...quarters]) => quarters[q])));
  const totals = [...byQuarter, sum(byQuarter)].map((value, i) => formula(`${"BCDEF"[i]}${last + 1}`, `SUM(${"BCDEF"[i]}${FIRST}:${"BCDEF"[i]}${last})`, value, 5)).join("");
  const footer = `<row r="${last + 1}">${text(`A${last + 1}`, "Total", 4)}${totals}${text(`G${last + 1}`, "", 4)}</row>`;
  const sheet = (data: string, after = "") =>
    `${XML}<worksheet xmlns="${OFFICE}/spreadsheetml/2006/main"><cols><col min="1" max="1" width="18" customWidth="1"/><col min="2" max="7" width="12" customWidth="1"/></cols><sheetData>${data}</sheetData>${after}</worksheet>`;
  return zip({
    "[Content_Types].xml": contentTypes({
      "/xl/workbook.xml": "spreadsheetml.sheet.main",
      "/xl/worksheets/sheet1.xml": "spreadsheetml.worksheet",
      "/xl/worksheets/sheet2.xml": "spreadsheetml.worksheet",
      "/xl/styles.xml": "spreadsheetml.styles",
    }),
    "_rels/.rels": relationships(["r1", "officeDocument", "xl/workbook.xml"]),
    "xl/_rels/workbook.xml.rels": relationships(["r1", "worksheet", "worksheets/sheet1.xml"], ["r2", "worksheet", "worksheets/sheet2.xml"], ["r3", "styles", "styles.xml"]),
    "xl/workbook.xml": `${XML}<workbook xmlns="${OFFICE}/spreadsheetml/2006/main" xmlns:r="${REL}"><sheets><sheet name="Budget 2026" sheetId="1" r:id="r1"/><sheet name="Notes" sheetId="2" r:id="r2"/></sheets></workbook>`,
    "xl/styles.xml": `${XML}<styleSheet xmlns="${OFFICE}/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0"/></numFmts><fonts count="4"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><b/><sz val="14"/><color rgb="FF1F4E79"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF1F4E79"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFDDEBF7"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="7"><xf fontId="0" fillId="0" borderId="0"/><xf fontId="1" fillId="2" borderId="0" applyFont="1" applyFill="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" applyNumberFormat="1"/><xf fontId="2" fillId="0" borderId="0" applyFont="1"/><xf fontId="3" fillId="3" borderId="0" applyFont="1" applyFill="1"/><xf numFmtId="164" fontId="3" fillId="3" borderId="0" applyFont="1" applyFill="1" applyNumberFormat="1"/><xf fontId="0" fillId="0" borderId="0" applyFont="1"/></cellXfs></styleSheet>`,
    "xl/worksheets/sheet1.xml": sheet(`${title}${header}${rows.join("")}${footer}`, '<mergeCells count="1"><mergeCell ref="A1:G1"/></mergeCells>'),
    "xl/worksheets/sheet2.xml": sheet(`<row r="1">${text("A1", "Figures are fictional.")}</row>`),
  });
}

function pptx() {
  const ns = `xmlns:a="${OFFICE}/drawingml/2006/main" xmlns:r="${REL}" xmlns:p="${OFFICE}/presentationml/2006/main"`;
  const tree = (shapes: string) =>
    `<p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>${shapes}</p:spTree></p:cSld>`;
  type Box = { x: number; y: number; w: number; h: number; fill?: string; lines?: string[]; size?: number; color?: string; bold?: boolean };
  const box = ({ x, y, w, h, fill, lines = [], size = 18, color = "1F2937", bold }: Box, index: number) =>
    `<p:sp><p:nvSpPr><p:cNvPr id="${index + 2}" name="Box ${index + 2}"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="${x}" y="${y}"/><a:ext cx="${w}" cy="${h}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom>${fill ? `<a:solidFill><a:srgbClr val="${fill}"/></a:solidFill>` : "<a:noFill/>"}</p:spPr><p:txBody><a:bodyPr/><a:lstStyle/>${(lines.length ? lines : [""])
      .map((line) => `<a:p><a:pPr algn="l"/><a:r><a:rPr lang="en-US" sz="${size * 100}"${bold ? ' b="1"' : ""}><a:solidFill><a:srgbClr val="${color}"/></a:solidFill></a:rPr><a:t>${line}</a:t></a:r></a:p>`)
      .join("")}</p:txBody></p:sp>`;
  const WIDTH = 12_192_000;
  const HEIGHT = 6_858_000;
  const MARGIN = 762_000;
  const cover = (color: string, title: string, subtitle: string): Box[] => [
    { x: 0, y: 0, w: WIDTH, h: HEIGHT, fill: color },
    { x: MARGIN, y: 2_300_000, w: WIDTH - 2 * MARGIN, h: 1_000_000, lines: [title], size: 54, color: "FFFFFF", bold: true },
    { x: MARGIN, y: 3_400_000, w: WIDTH - 2 * MARGIN, h: 600_000, lines: [subtitle], size: 24, color: "FFFFFF" },
  ];
  const content = (color: string, title: string, ...body: Box[]): Box[] => [
    { x: 0, y: 0, w: WIDTH, h: 380_000, fill: color },
    { x: MARGIN, y: 800_000, w: WIDTH - 2 * MARGIN, h: 900_000, lines: [title], size: 40, color, bold: true },
    ...body,
  ];
  const list = (...lines: string[]): Box => ({ x: MARGIN, y: 2_200_000, w: WIDTH - 2 * MARGIN, h: 3_600_000, lines: lines.map((line) => `\u2022 ${line}`), size: 28 });
  const bars = (color: string, values: Array<[label: string, value: number]>) =>
    values.flatMap(([label, value], i): Box[] => {
      const x = 1_200_000 + i * 2_600_000;
      const h = value * 36_000;
      return [
        { x, y: 5_850_000 - h, w: 1_600_000, h, fill: color },
        { x: x - 100_000, y: 5_950_000, w: 2_300_000, h: 500_000, lines: [`${label}: ${value}k`], size: 20, bold: true },
      ];
    });
  const slides = [
    cover("1F4E79", "Product update", "Acme Studio. Fictional sample deck."),
    content("1F4E79", "What we shipped", list("Realtime collaboration for 40k teams", "Offline mode on mobile", "New billing dashboard", "Faster search")),
    content("217346", "Active teams", ...bars("217346", [["Q1", 38], ["Q2", 52], ["Q3", 71], ["Q4 plan", 90]])),
    content("5B2A86", "Roadmap", list("Q2: templates marketplace", "Q3: enterprise audit log", "Q4: public API")),
    content("C43E1C", "Team", list("Engineering: 24", "Design: 6", "Customer success: 9")),
    cover("C43E1C", "Thank you", "Questions are welcome."),
  ];
  const map =
    '<p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>';
  const color = (name: string, value: string) => `<a:${name}><a:srgbClr val="${value}"/></a:${name}>`;
  const scheme = Object.entries({ dk1: "1F2937", lt1: "FFFFFF", dk2: "1F4E79", lt2: "EEF2F6", accent1: "1F4E79", accent2: "217346", accent3: "5B2A86", accent4: "C43E1C", accent5: "2563EB", accent6: "A16207", hlink: "2563EB", folHlink: "7E22CE" })
    .map(([name, value]) => color(name, value))
    .join("");
  const fill = '<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>';
  const line = `<a:ln w="6350">${fill}</a:ln>`;
  const effect = "<a:effectStyle><a:effectLst/></a:effectStyle>";
  const font = '<a:latin typeface="Calibri"/><a:ea typeface=""/><a:cs typeface=""/>';
  const files: Record<string, string> = {
    "[Content_Types].xml": contentTypes({
      "/ppt/presentation.xml": "presentationml.presentation.main",
      "/ppt/slideMasters/slideMaster1.xml": "presentationml.slideMaster",
      "/ppt/slideLayouts/slideLayout1.xml": "presentationml.slideLayout",
      "/ppt/theme/theme1.xml": "theme",
      ...Object.fromEntries(slides.map((_, i) => [`/ppt/slides/slide${i + 1}.xml`, "presentationml.slide"])),
    }),
    "_rels/.rels": relationships(["r1", "officeDocument", "ppt/presentation.xml"]),
    "ppt/_rels/presentation.xml.rels": relationships(
      ["rId1", "slideMaster", "slideMasters/slideMaster1.xml"],
      ["rId2", "theme", "theme/theme1.xml"],
      ...slides.map((_, i): [string, string, string] => [`rId${i + 10}`, "slide", `slides/slide${i + 1}.xml`]),
    ),
    "ppt/presentation.xml": `${XML}<p:presentation ${ns}><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:sldIdLst>${slides.map((_, i) => `<p:sldId id="${256 + i}" r:id="rId${i + 10}"/>`).join("")}</p:sldIdLst><p:sldSz cx="12192000" cy="6858000"/><p:notesSz cx="6858000" cy="9144000"/><p:defaultTextStyle/></p:presentation>`,
    "ppt/slideMasters/slideMaster1.xml": `${XML}<p:sldMaster ${ns}>${tree("")}${map}<p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst><p:txStyles><p:titleStyle/><p:bodyStyle/><p:otherStyle/></p:txStyles></p:sldMaster>`,
    "ppt/slideMasters/_rels/slideMaster1.xml.rels": relationships(["rId1", "slideLayout", "../slideLayouts/slideLayout1.xml"], ["rId2", "theme", "../theme/theme1.xml"]),
    "ppt/slideLayouts/slideLayout1.xml": `${XML}<p:sldLayout ${ns}>${tree("")}<p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>`,
    "ppt/slideLayouts/_rels/slideLayout1.xml.rels": relationships(["rId1", "slideMaster", "../slideMasters/slideMaster1.xml"]),
    "ppt/theme/theme1.xml": `${XML}<a:theme xmlns:a="${OFFICE}/drawingml/2006/main" name="Demo"><a:themeElements><a:clrScheme name="Demo">${scheme}</a:clrScheme><a:fontScheme name="Demo"><a:majorFont>${font}</a:majorFont><a:minorFont>${font}</a:minorFont></a:fontScheme><a:fmtScheme name="Demo"><a:fillStyleLst>${fill.repeat(3)}</a:fillStyleLst><a:lnStyleLst>${line.repeat(3)}</a:lnStyleLst><a:effectStyleLst>${effect.repeat(3)}</a:effectStyleLst><a:bgFillStyleLst>${fill.repeat(3)}</a:bgFillStyleLst></a:fmtScheme></a:themeElements></a:theme>`,
  };
  slides.forEach((slide, i) => {
    files[`ppt/slides/slide${i + 1}.xml`] = `${XML}<p:sld ${ns}>${tree(slide.map(box).join(""))}<p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>`;
    files[`ppt/slides/_rels/slide${i + 1}.xml.rels`] = relationships(["rId1", "slideLayout", "../slideLayouts/slideLayout1.xml"]);
  });
  return zip(files);
}

function pdf() {
  // Colours are RGB from 0 to 1; the origin is the bottom left corner of an A4 page.
  const NAVY = "0.12 0.31 0.47";
  const GREY = "0.42 0.45 0.50";
  const INK = "0.12 0.16 0.22";
  const text = (x: number, y: number, size: number, value: string, color = INK, bold = false) => `${color} rg BT /${bold ? "F2" : "F1"} ${size} Tf ${x} ${y} Td (${value}) Tj ET`;
  const rect = (x: number, y: number, w: number, h: number, color: string) => `${color} rg ${x} ${y} ${w} ${h} re f`;
  const rule = (y: number) => `0.85 0.88 0.91 RG 0.75 w 48 ${y} m 547 ${y} l S`;
  const banner = (title: string, subtitle: string) => [rect(0, 722, 595, 120, NAVY), text(48, 784, 26, title, "1 1 1", true), text(48, 758, 12, subtitle, "0.85 0.91 0.96")];
  const heading = (y: number, value: string) => [text(48, y, 17, value, NAVY, true), rule(y - 10)];
  const table = (top: number, rows: string[][]) =>
    rows.flatMap((row, i) => {
      const y = top - i * 28;
      return [...(i ? [] : [rect(48, y - 9, 499, 28, "0.93 0.95 0.97")]), ...row.map((value, column) => text(60 + column * 166, y, 12, value, INK, !i)), rule(y - 9)];
    });
  const stats = [["40k", "Active teams"], ["99.98%", "Uptime"], ["4.8", "App rating"]].flatMap(([value, label], i) => {
    const x = 48 + i * 170;
    return [rect(x, 574, 159, 70, "0.95 0.97 0.99"), text(x + 16, 609, 24, value, "0.15 0.39 0.92", true), text(x + 16, 588, 11, label, GREY)];
  });
  const streams = [
    [
      ...banner("Annual product report 2026", "Acme Studio. Fictional sample document."),
      ...heading(676, "Highlights"),
      ...stats,
      ...heading(528, "Revenue by quarter"),
      ...table(490, [["Quarter", "Revenue", "Growth"], ["Q1", "$1.20M", "+12%"], ["Q2", "$1.46M", "+22%"], ["Q3", "$1.71M", "+17%"], ["Q4", "$2.05M", "+20%"]]),
      ...heading(316, "Summary"),
      text(48, 282, 12, "Revenue grew in every quarter, led by larger teams moving to the yearly plan."),
      text(48, 264, 12, "Offline mode and the new billing dashboard were the most requested features."),
    ],
    [
      ...banner("Plans for next year", "Acme Studio. Fictional sample document."),
      ...heading(676, "Roadmap"),
      ...table(638, [["Quarter", "Project", "Owner"], ["Q2", "Templates marketplace", "Linh"], ["Q3", "Enterprise audit log", "Minh"], ["Q4", "Public API", "Hana"]]),
    ],
  ].map((operations) => operations.join("\n"));
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    `<< /Type /Pages /Kids [${streams.map((_, i) => `${5 + i * 2} 0 R`).join(" ")}] /Count ${streams.length} >>`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>",
    ...streams.flatMap((stream, i) => [
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${6 + i * 2} 0 R >>`,
      `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    ]),
  ];
  let out = "%PDF-1.4\n";
  const offsets = objects.map((object, i) => {
    const offset = out.length;
    out += `${i + 1} 0 obj\n${object}\nendobj\n`;
    return offset;
  });
  const xref = out.length;
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return out;
}

/** Two seconds of a soft two-note chime. */
function wav() {
  const rate = 22050;
  const samples = rate * 2;
  const view = new DataView(new ArrayBuffer(44 + samples * 2));
  const ascii = (offset: number, value: string) => [...value].forEach((character, i) => view.setUint8(offset + i, character.charCodeAt(0)));
  ascii(0, "RIFF");
  view.setUint32(4, 36 + samples * 2, true);
  ascii(8, "WAVEfmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  ascii(36, "data");
  view.setUint32(40, samples * 2, true);
  for (let i = 0; i < samples; i += 1) {
    const time = i / rate;
    const note = time < 0.7 ? { frequency: 523, start: 0 } : { frequency: 784, start: 0.7 };
    view.setInt16(44 + i * 2, Math.sin(2 * Math.PI * note.frequency * time) * Math.exp(-3 * (time - note.start)) * 9000, true);
  }
  return view.buffer as ArrayBuffer;
}

const SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1000" viewBox="0 0 1600 1000"><rect width="1600" height="1000" fill="#dbe9f4"/><circle cx="1240" cy="260" r="110" fill="#f6b84b"/><path d="M0 700 380 330 640 610 900 260 1600 820V1000H0Z" fill="#4f7ea6"/><path d="M0 830 460 560 860 860 1180 600 1600 900V1000H0Z" fill="#2f5877"/><text x="70" y="120" font-family="sans-serif" font-size="56" fill="#1f3b52">Zoom, drag and rotate me</text></svg>`;

const MARKDOWN = `# Release checklist

Rendered as **GitHub-flavoured Markdown**, with a source view.

- [x] Update dependencies
- [x] Fix the reported bugs
- [ ] Publish the release

| Package | Before | After |
|---|---:|---:|
| marked | 18.3.0 | 18.4.5 |
| vitest | 5.1.1 | 5.1.2 |

> Raw HTML is sanitized, so a document cannot restyle the app or run scripts.

\`\`\`ts
const preview = await open("report.xlsx");
\`\`\`
`;

const CODE = `import { useState } from "react";
import { DocumentPreviewDialog, type DocumentPreviewFile } from "@underverse-ui/document-preview";

// Open any file in a dialog sized to the document.
export function Attachments({ files }: { files: DocumentPreviewFile[] }) {
  const [file, setFile] = useState<DocumentPreviewFile | null>(null);
  return (
    <>
      {files.map((item) => (
        <button key={item.url} onClick={() => setFile(item)}>{item.name}</button>
      ))}
      <DocumentPreviewDialog file={file} files={files} onFileChange={setFile} onClose={() => setFile(null)} />
    </>
  );
}
`;

const HTML = `<style>h1{color:#1f4e79}td,th{border:1px solid #cbd5e1;padding:6px 12px}</style><h1>Invoice 2026-114</h1><p>Rendered in a sandboxed frame without scripts.</p><table><tr><th>Item</th><th>Amount</th></tr><tr><td>Design review</td><td>$1,200</td></tr></table>`;

const csv = () =>
  ["Order,Customer,City,Amount,Status", ...Array.from({ length: 5000 }, (_, i) => {
    const city = ["Hà Nội", "Seoul", "Tokyo", "Berlin", "Austin"][i % 5];
    return `SO-${10001 + i},Customer ${(i * 37) % 900},${city},${((i * 7919) % 90000) / 100},${["Paid", "Pending", "Refunded"][i % 3]}`;
  })].join("\n");
const json = () => JSON.stringify({ name: "document-preview", formats: ["pdf", "docx", "xlsx", "pptx"], dialog: { sizing: "per kind", maxHeight: "100dvh - 7rem" }, locales: ["en", "vi", "ko", "ja"] });

const SAMPLES: Sample[] = [
  { name: "annual-report.pdf", type: "application/pdf", build: pdf },
  { name: "meeting-notes.docx", type: "", build: docx },
  { name: "budget-2026.xlsx", type: "", build: xlsx },
  { name: "product-update.pptx", type: "", build: pptx },
  { name: "orders.csv", type: "text/csv", build: csv },
  { name: "mountains.svg", type: "image/svg+xml", build: () => SVG },
  { name: "checklist.md", type: "text/markdown", build: () => MARKDOWN },
  { name: "attachments.tsx", type: "text/plain", build: () => CODE },
  { name: "config.json", type: "application/json", build: json },
  { name: "invoice.html", type: "text/html", build: () => HTML },
  { name: "chime.wav", type: "audio/wav", build: wav },
  {
    name: "project.zip",
    type: "application/zip",
    build: async () =>
      zip({ "README.md": MARKDOWN, "src/attachments.tsx": CODE, "src/assets/mountains.svg": SVG, "data/orders.csv": csv(), "data/budget-2026.xlsx": await xlsx(), "docs/notes.docx": await docx() }),
  },
  { name: "old-letter.doc", type: "application/msword", build: () => "legacy" },
];

export function toPreviewFile(blob: Blob, name: string): DocumentPreviewFile {
  return { url: URL.createObjectURL(blob), name, contentType: blob.type || null, sizeBytes: blob.size };
}

export function buildSamples(): Promise<DocumentPreviewFile[]> {
  return Promise.all(SAMPLES.map(async ({ name, type, build }) => toPreviewFile(new Blob([await build()], { type }), name)));
}
