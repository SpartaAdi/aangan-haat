import "server-only";
import ExcelJS from "exceljs";

/**
 * Roster export (S5): one .xlsx of the host's own students, built on the server only (ExcelJS never reaches a
 * phone bundle). Row 1 is the warning in English and Hindi; row 2 the headings; then one row per enrollment.
 * Phone numbers are written as text (Excel would turn 9876543210 into 9.88E+09).
 */
export type ExportRow = {
  batch: string;
  parent: string;
  phone: string;
  child: string;
  age: string;
  status: string;
  joined: string;
  discount: string;
};

export async function rosterXlsx(warning: string, head: ExportRow, rows: ExportRow[]): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Aangan Haat";
  const ws = wb.addWorksheet("Students");
  const keys = Object.keys(head) as (keyof ExportRow)[];
  ws.columns = keys.map((k) => ({ key: k, width: k === "batch" ? 30 : k === "discount" ? 28 : 18 }));
  const w = ws.getRow(1);
  w.getCell(1).value = warning;
  w.font = { bold: true, color: { argb: "FFC0262D" } };
  ws.mergeCells(1, 1, 1, keys.length);
  const h = ws.getRow(2);
  keys.forEach((k, i) => (h.getCell(i + 1).value = head[k]));
  h.font = { bold: true };
  for (const r of rows) {
    const row = ws.addRow(keys.map((k) => r[k]));
    row.getCell(keys.indexOf("phone") + 1).numFmt = "@";
  }
  ws.views = [{ state: "frozen", ySplit: 2 }];
  return Buffer.from(await wb.xlsx.writeBuffer());
}
