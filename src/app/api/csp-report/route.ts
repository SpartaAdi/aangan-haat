import { NextResponse } from "next/server";
import { reduceReport, reportsFrom } from "@/lib/security/csp";
import { createSupabaseAdmin } from "@/lib/supabase/admin";

/**
 * S12b Part 2 · where browsers send Content-Security-Policy (Report-Only) violations. Each report is reduced to the
 * directive and the blocked host (never a path, query string, page address or anything about the person), then
 * counted per day (csp_report_bump; at most 500 different rows a day). Always 204: a browser does nothing with the
 * answer, and a stranger learns nothing.
 */
export const dynamic = "force-dynamic";

const MAX_BODY = 16_000;
const done = () => new NextResponse(null, { status: 204, headers: { "cache-control": "no-store" } });

export async function POST(req: Request) {
  try {
    const text = await req.text();
    if (text.length > MAX_BODY) return done();
    const seen = new Set<string>();
    const admin = createSupabaseAdmin();
    for (const r of reportsFrom(JSON.parse(text))) {
      const one = reduceReport(r.directive, r.blocked);
      if (!one || seen.has(`${one.directive} ${one.host}`)) continue;
      seen.add(`${one.directive} ${one.host}`);
      await admin.rpc("csp_report_bump", { p_directive: one.directive, p_host: one.host });
    }
  } catch {
    // Bad JSON or no database: nothing to count.
  }
  return done();
}
