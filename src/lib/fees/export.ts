import "server-only";
import ExcelJS from "exceljs";

/** Fees export (S7): one month's ledger as .xlsx, built on the server only. Row 1 = warning; row 2 = headings. */
export async function feesXlsx(warning: string, head: Record<string, string>, rows: Record<string, string | number>[], textCols: string[]): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Aangan Haat";
  const ws = wb.addWorksheet("Fees");
  const keys = Object.keys(head);
  ws.columns = keys.map((k) => ({ key: k, width: k === "batch" || k === "fee" || k === "page" ? 30 : 18 }));
  const w = ws.getRow(1);
  w.getCell(1).value = warning;
  w.font = { bold: true, color: { argb: "FFC0262D" } };
  ws.mergeCells(1, 1, 1, keys.length);
  const h = ws.getRow(2);
  keys.forEach((k, i) => (h.getCell(i + 1).value = head[k] ?? ""));
  h.font = { bold: true };
  for (const r of rows) {
    const row = ws.addRow(keys.map((k) => r[k] ?? ""));
    for (const c of textCols) row.getCell(keys.indexOf(c) + 1).numFmt = "@";
  }
  ws.views = [{ state: "frozen", ySplit: 2 }];
  return Buffer.from(await wb.xlsx.writeBuffer());
}
