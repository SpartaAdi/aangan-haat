import { NextResponse, type NextRequest } from "next/server";
import { loadAdminGate } from "@/lib/admin/session";
import { templateCsv, templateXlsx } from "@/lib/concierge/files";

export const dynamic = "force-dynamic";

/** GET /admin/import/template?format=xlsx|csv[&sample=1] — admins only (else the normal 404). */
export async function GET(req: NextRequest) {
  if ((await loadAdminGate()).gate !== "ok") return new NextResponse(null, { status: 404 });
  const format = req.nextUrl.searchParams.get("format") === "csv" ? "csv" : "xlsx";
  const sample = req.nextUrl.searchParams.get("sample") === "1";
  const name = `aangan-import-${sample ? "SAMPLE" : "template"}.${format}`;
  const headers = {
    "content-disposition": `attachment; filename="${name}"`,
    "cache-control": "no-store",
    "content-type": format === "csv" ? "text/csv; charset=utf-8" : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  };
  if (format === "csv") return new NextResponse(templateCsv(sample), { headers });
  return new NextResponse(await templateXlsx(sample), { headers });
}
