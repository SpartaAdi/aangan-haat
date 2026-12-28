import "server-only";
import ExcelJS from "exceljs";

/** One cell value as the database sent it (my_data_export). */
export type Cell = string | number | boolean | null;
export type DataExport = Record<string, Record<string, Cell>[] | null>;

/** The sheets in file order. A key the database sends that isn't here is left out (new data needs a label first). */
export const SHEETS = [
  "profile",
  "consents",
  "flat_checks",
  "preferences",
  "saved",
  "follows",
  "looking_for",
  "help_requests",
  "complaints",
  "page_reports",
  "trials",
  "waitlists",
  "my_ratings",
  "my_recommendations",
  "my_events",
  "my_entries",
  "children",
  "children_attendance",
  "children_notices",
  "children_fees",
  "progress_agreed",
  "progress",
  "tags_about_me",
  "messages_to_me",
  "tiffin",
  // R4a (A.14)
  "tiffin_breaks",
  "tiffin_paid",
  "phones_for_alerts",
  "pages",
  "host_agreement",
  "food_declarations",
  "fssai_checks",
  "page_ratings",
  "classes",
  "students",
  "waitlist_requests",
  "class_levels",
  "levels_recorded",
  "family_tags",
  "events",
  "entry_results",
  "attendance",
  "fees",
  "menu",
  "catalogue",
  "food_orders",
  "jobs",
  "tiffin_customers",
  "tiffin_notices",
  "tiffin_money",
  "messages_sent",
  "tools",
  "offers",
  // R4b
  "extra_tools",
] as const;
export type SheetKey = (typeof SHEETS)[number];

/** Columns whose digits must stay text (a phone number must not turn into 9.19E+11). */
const TEXT_COLS = new Set(["phone", "upi", "fssai", "link_code", "flat"]);
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const STAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;

export type ExportWords = {
  sheet: (k: SheetKey) => string;
  /** Column heading; unknown keys come back as the key itself. */
  col: (k: string) => string;
  yes: string;
  no: string;
  aboutTitle: string;
  aboutLines: string[];
  warning: string;
};

/** "2026-12-19T08:30:00+00:00" → "19 Dec 2026, 2:00 pm" (India time); "2026-12-19" → "19 Dec 2026". */
export function cellText(v: Cell, words: Pick<ExportWords, "yes" | "no">, locale: string): string | number {
  if (v === null || v === undefined) return "";
  if (typeof v === "boolean") return v ? words.yes : words.no;
  if (typeof v === "number") return v;
  if (DATE_ONLY.test(v)) return new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${v}T00:00:00Z`));
  if (STAMP.test(v)) {
    const d = new Date(v);
    if (!Number.isNaN(d.getTime()))
      return new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" }).format(d);
  }
  return v;
}

/** Sheet names: ≤ 31 characters, none of : \ / ? * [ ], unique. */
export function sheetName(name: string, used: Set<string>): string {
  const base = name.replace(/[:\\/?*[\]]/g, " ").slice(0, 31).trim() || "Sheet";
  let out = base;
  for (let i = 2; used.has(out.toLowerCase()); i++) out = `${base.slice(0, 28)} ${i}`;
  used.add(out.toLowerCase());
  return out;
}

/** The sheets that have rows, in file order. */
export function filledSheets(data: DataExport): SheetKey[] {
  return SHEETS.filter((k) => Array.isArray(data[k]) && (data[k]?.length ?? 0) > 0);
}

/**
 * Download my data (S12a): first sheet "What's in this file" (+ the don't-forward warning), then one sheet per kind of
 * data, row 1 = warning, row 2 = headings. Built on the server only (no browser code).
 */
export async function dataXlsx(data: DataExport, words: ExportWords, locale: string): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Aangan Haat";
  const used = new Set<string>();
  const about = wb.addWorksheet(sheetName(words.aboutTitle, used));
  about.columns = [{ width: 90 }];
  about.addRow([words.warning]).font = { bold: true, color: { argb: "FFC0262D" } };
  about.addRow([words.aboutTitle]).font = { bold: true, size: 14 };
  for (const line of words.aboutLines) about.addRow([line]);
  about.addRow([]);
  const sheets = filledSheets(data);
  for (const k of sheets) about.addRow([`• ${words.sheet(k)} (${data[k]?.length ?? 0})`]);

  for (const k of sheets) {
    const rows = data[k] ?? [];
    const keys = [...new Set(rows.flatMap((r) => Object.keys(r)))];
    const ws = wb.addWorksheet(sheetName(words.sheet(k), used));
    ws.columns = keys.map((c) => ({ key: c, width: c === "text" || c === "about" || c === "reply" ? 50 : 20 }));
    const w = ws.getRow(1);
    w.getCell(1).value = words.warning;
    w.font = { bold: true, color: { argb: "FFC0262D" } };
    if (keys.length > 1) ws.mergeCells(1, 1, 1, keys.length);
    const h = ws.getRow(2);
    keys.forEach((c, i) => (h.getCell(i + 1).value = words.col(c)));
    h.font = { bold: true };
    for (const r of rows) {
      const row = ws.addRow(keys.map((c) => cellText(r[c] ?? null, words, locale)));
      keys.forEach((c, i) => {
        if (TEXT_COLS.has(c)) row.getCell(i + 1).numFmt = "@";
      });
    }
    ws.views = [{ state: "frozen", ySplit: 2 }];
  }
  return Buffer.from(await wb.xlsx.writeBuffer());
}
