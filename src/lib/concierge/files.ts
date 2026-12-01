import "server-only";
import ExcelJS from "exceljs";
import { parseCsv, toCsv, type Cell } from "./parse";
import { COLUMN_RULES, COLUMNS, LIMITS, SAMPLE_ROWS } from "./template";

/**
 * Reading and writing the import files. Server only: ExcelJS never reaches a phone.
 * Reads the FIRST sheet of an .xlsx, or a UTF-8 .csv.
 */
export type ReadResult = { ok: true; rows: Cell[][] } | { ok: false; problem: "too_big" | "bad_type" | "unreadable" };

function plain(v: ExcelJS.CellValue): Cell {
  if (v === null || v === undefined) return null;
  if (typeof v === "string" || typeof v === "number" || typeof v === "boolean" || v instanceof Date) return v;
  if (typeof v === "object") {
    if ("richText" in v) return v.richText.map((p) => p.text).join("");
    if ("formula" in v || "sharedFormula" in v) return plain((v as ExcelJS.CellFormulaValue).result as ExcelJS.CellValue);
    if ("text" in v) return String((v as ExcelJS.CellHyperlinkValue).text);
    if ("error" in v) return null;
  }
  return null;
}

export async function readImportFile(name: string, data: ArrayBuffer): Promise<ReadResult> {
  if (data.byteLength > LIMITS.fileBytes) return { ok: false, problem: "too_big" };
  const lower = name.toLowerCase();
  try {
    if (lower.endsWith(".csv")) {
      const text = new TextDecoder("utf-8", { fatal: false }).decode(data);
      return { ok: true, rows: parseCsv(text) };
    }
    if (lower.endsWith(".xlsx")) {
      const wb = new ExcelJS.Workbook();
      await wb.xlsx.load(data);
      const ws = wb.worksheets[0];
      if (!ws) return { ok: true, rows: [] };
      const rows: Cell[][] = [];
      ws.eachRow({ includeEmpty: true }, (row, n) => {
        if (n > LIMITS.rows + 50) return;
        const values = row.values as ExcelJS.CellValue[];
        // row.values is 1-based (index 0 is empty).
        rows[n - 1] = values.slice(1).map(plain);
      });
      for (let i = 0; i < rows.length; i++) rows[i] ??= [];
      return { ok: true, rows };
    }
    return { ok: false, problem: "bad_type" };
  } catch {
    return { ok: false, problem: "unreadable" };
  }
}

const sampleValues = () => SAMPLE_ROWS.map((r) => COLUMNS.map((c) => r[c]));

export function templateCsv(sample: boolean): string {
  return toCsv([[...COLUMNS], ...(sample ? sampleValues() : [])]);
}

export async function templateXlsx(sample: boolean): Promise<ArrayBuffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Aangan Haat";
  const ws = wb.addWorksheet(sample ? "SAMPLE drafts" : "Drafts");
  ws.columns = COLUMNS.map((c) => ({
    header: c,
    key: c,
    width: c === "business_name" || c === "admin_note" ? 34 : c === "timings_note" ? 24 : 16,
    // Text, so Excel keeps phone numbers whole and dates as typed (DD-MM-YYYY).
    style: { numFmt: "@" },
  }));
  ws.getRow(1).font = { bold: true };
  ws.views = [{ state: "frozen", ySplit: 1 }];
  if (sample) for (const r of sampleValues()) ws.addRow(r);
  // Pre-format the empty rows as Text too (column style covers new cells in most apps; this covers the rest).
  for (let r = 2; r <= 201; r++) for (let c = 1; c <= COLUMNS.length; c++) ws.getCell(r, c).numFmt = "@";

  const help = wb.addWorksheet("How to fill");
  help.columns = [
    { header: "Column", key: "c", width: 18 },
    { header: "Rule", key: "r", width: 90 },
  ];
  help.getRow(1).font = { bold: true };
  for (const c of COLUMNS) help.addRow({ c, r: COLUMN_RULES[c] });
  help.addRow({});
  help.addRow({ c: "Never", r: "Add columns for flat number, fees, children or photos. The upload refuses any extra column." });
  help.addRow({ c: "Upload", r: "Only the first sheet is read. One header row, then one business per row." });
  if (sample) help.addRow({ c: "SAMPLE", r: "The rows on the first sheet are fake (fake numbers). Don't send claim links to them." });
  const out = await wb.xlsx.writeBuffer();
  return out as ArrayBuffer;
}
