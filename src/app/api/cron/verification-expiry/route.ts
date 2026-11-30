import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { SupabaseStorageAdapter } from "@/lib/adapters/storage/supabase";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { runVerificationExpiry } from "@/lib/verification/expiry";

export const dynamic = "force-dynamic";

/** Vercel sends `Authorization: Bearer $CRON_SECRET` to its cron jobs. Nothing else gets in. */
function authorized(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 16) return false;
  const given = Buffer.from(req.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${secret}`);
  return given.length === want.length && timingSafeEqual(given, want);
}

/** Daily (vercel.json crons, 03:00 IST): delete flat-check files pending > 30 days. Counts only in the reply. */
export async function GET(req: NextRequest) {
  if (!authorized(req)) return new NextResponse(null, { status: 404 });
  try {
    const db = createSupabaseAdmin();
    const report = await runVerificationExpiry(db, new SupabaseStorageAdapter(db));
    return NextResponse.json(report, { status: report.failed ? 500 : 200, headers: { "cache-control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "failed" }, { status: 500, headers: { "cache-control": "no-store" } });
  }
}
