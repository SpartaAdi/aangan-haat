import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { SupabaseStorageAdapter } from "@/lib/adapters/storage/supabase";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { runPhotoWork } from "@/lib/host/photo-files";
import { runVerificationExpiry } from "@/lib/verification/expiry";
import { runAccountDeletion } from "@/lib/privacy/account-delete";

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
 *  3. finish any photo file work left half-done: moves to the public bucket, deletions, orphans (S4);
 *  4. roster retention (S5): 90 days after a student's last left_on (no trial/active enrollment left in that
 *     business) delete phone, parent name and child first name; the stub keeps counts (one audit row + count).
 *     S6a: the same step deletes those enrolments' attendance and days history (audit 'attendance.purged' + count).
 *     S6b: and their parents' notices (audit 'notice.purged' + count).
 *  5. parents' notices (S6b): deleted 30 days after their last day (audit 'notice.purged' + count).
 *  5b. host messages (S8): deleted after 90 days with their recipient rows; cancelled dates 30 days after the date.
 *  6. closed pages (S7d): deleted for good 90 days after closing once no student's details are kept (step 4);
 *     audit 'page.closed_deleted' each. Runs before the photo work so their photo files go the same night.
 *  7. S12a: accounts whose 7-day deletion wait ran out are deleted (flat-proof files, then the sign-in user;
 *     the cascade removes the rest; audit 'account.deleted'). Before the photo work, for the same reason.
 *  8. S12a: resolved complaints / closed help requests / closed page reports go 1 year after closing.
 *  9. S13d1: who said Going / Interested goes 90 days after the event ends (the event itself holds nobody's details).
 * 10. R4a: half-finished sign-ups. 7 days after the last try, only if the person never said yes to the terms or the
 *     18+ tick and nothing at all hangs on the account; admins never (audit 'signup.expired', a count).
 */
export async function GET(req: NextRequest) {
  if (!authorized(req)) return new NextResponse(null, { status: 404 });
  try {
    const db = createSupabaseAdmin();
    const report = await runVerificationExpiry(db, new SupabaseStorageAdapter(db));
    const drafts = await db.rpc("system_expire_drafts");
    const draftsExpired = drafts.error ? null : Number(drafts.data ?? 0);
    const purge = await db.rpc("system_purge_left_students");
    const studentsPurged = purge.error ? null : Number(purge.data ?? 0);
    // S7d: closed pages go for good 90 days after closing, once no child's details are kept. Before the photo
    // work, so their photo files (queued by the delete) are removed in the same run.
    const closed = await db.rpc("system_delete_closed_pages");
    const closedPagesDeleted = closed.error ? null : Number(closed.data ?? 0);
    // S12a: deletions whose 7-day wait has run out.
    let accounts: Awaited<ReturnType<typeof runAccountDeletion>> | null = null;
    try {
      accounts = await runAccountDeletion(db, new SupabaseStorageAdapter(db));
    } catch {
      accounts = null;
    }
    const photos = await runPhotoWork(db, new SupabaseStorageAdapter(db));
    // S6b: parents' notices are deleted 30 days after their last day.
    const notices = await db.rpc("system_purge_notices");
    const noticesPurged = notices.error ? null : Number(notices.data ?? 0);
    // S8: phones whose alerts haven't worked for 60 days are forgotten.
    const push = await db.rpc("system_purge_push");
    const pushPurged = push.error ? null : Number(push.data ?? 0);
    const messages = await db.rpc("system_purge_messages");
    const messagesPurged = messages.error ? null : Number(messages.data ?? 0);
    // S9: "What are you looking for?" texts are deleted after 180 days (counts on Home are computed live).
    const demand = await db.rpc("system_purge_demand");
    const demandPurged = demand.error ? null : Number(demand.data ?? 0);
    // S10: trial requests settle (expired / ended), children's names are wiped, old rows go after 400 days.
    const trials = await db.rpc("system_purge_trials");
    const trialsSettled = trials.error ? null : (trials.data as Record<string, number> | null);
    // S11a: a food seller's order log is kept 180 days after pickup, then deleted (she can export it any time).
    const food = await db.rpc("system_purge_food_orders");
    const foodOrdersPurged = food.error ? null : Number(food.data ?? 0);
    // S11a Part F: festive menus past "drop ends" switch their items off; old tiffin notices and dues are deleted.
    const extras = await db.rpc("system_food_extras_nightly");
    const foodExtras = extras.error ? null : (extras.data as Record<string, number> | null);
    // S11b: service jobs / made-at-home orders are kept 180 days after their date, then deleted.
    const catalog = await db.rpc("system_purge_catalog_jobs");
    const catalogJobsPurged = catalog.error ? null : Number(catalog.data ?? 0);
    // S12a: closed complaints, help requests and page reports are kept 1 year after closing.
    const closedRecs = await db.rpc("system_purge_closed_records");
    const closedRecordsPurged = closedRecs.error ? null : (closedRecs.data as Record<string, number> | null);
    // S13c: waitlist entries close after 180 days and are deleted 90 days after closing; stale offers go.
    const sched = await db.rpc("system_purge_scheduling");
    const schedulingPurged = sched.error ? null : (sched.data as Record<string, number> | null);
    // S13d1: answers to events, 90 days after the event ends.
    const answers = await db.rpc("system_purge_events");
    const eventAnswersPurged = answers.error ? null : Number(answers.data ?? 0);
    // R4a: the rule is asked again inside, under a lock, for each account.
    const signups = await db.rpc("system_delete_stale_signups");
    const signupsExpired = signups.error ? null : Number(signups.data ?? 0);
    const failed = signupsExpired === null || eventAnswersPurged === null || schedulingPurged === null || accounts === null || accounts.failed > 0 || closedRecordsPurged === null || report.failed || foodOrdersPurged === null || draftsExpired === null || photos.failed > 0 || studentsPurged === null || closedPagesDeleted === null || noticesPurged === null || pushPurged === null || messagesPurged === null || demandPurged === null || trialsSettled === null || foodExtras === null || catalogJobsPurged === null;
    return NextResponse.json({ ...report, draftsExpired, photos, studentsPurged, closedPagesDeleted, noticesPurged, pushPurged, messagesPurged, demandPurged, trialsSettled, foodOrdersPurged, foodExtras, catalogJobsPurged, accounts, closedRecordsPurged, schedulingPurged, eventAnswersPurged, signupsExpired }, { status: failed ? 500 : 200, headers: { "cache-control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "failed" }, { status: 500, headers: { "cache-control": "no-store" } });
  }
}
