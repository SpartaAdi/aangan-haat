import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { SupabaseStorageAdapter } from "@/lib/adapters/storage/supabase";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { runPhotoWork } from "@/lib/host/photo-files";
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

/**
 * Daily (vercel.json crons, 03:00 IST), counts only in the reply:
 *  1. delete flat-check files pending > 30 days (S3a);
 *  2. delete unclaimed concierge drafts older than 60 days, phone included (S3b; audit row + count each);
 *  3. finish any photo file work left half-done: moves to the public bucket, deletions, orphans (S4).
 */
export async function GET(req: NextRequest) {
  if (!authorized(req)) return new NextResponse(null, { status: 404 });
  try {
    const db = createSupabaseAdmin();
    const report = await runVerificationExpiry(db, new SupabaseStorageAdapter(db));
    const drafts = await db.rpc("system_expire_drafts");
    const draftsExpired = drafts.error ? null : Number(drafts.data ?? 0);
    const photos = await runPhotoWork(db, new SupabaseStorageAdapter(db));
    const failed = report.failed || draftsExpired === null || photos.failed > 0;
    return NextResponse.json({ ...report, draftsExpired, photos }, { status: failed ? 500 : 200, headers: { "cache-control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "failed" }, { status: 500, headers: { "cache-control": "no-store" } });
  }
}
