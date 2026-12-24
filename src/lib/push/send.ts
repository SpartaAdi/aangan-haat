import "server-only";
import { after } from "next/server";
import { getErrorReporter, ReportLine } from "@/lib/adapters/errors";
import { pushSender, type PushSender } from "@/lib/adapters/push/server";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { pushDelayMs, pushOrigin } from "./config";
import { adminAlert, attendanceAlert, followAlert, messageAlert, noticeAlert, trialAlert, trialChangeAlert, type AlertTexts, type FollowAlertTexts, type PushPayload, type TrialAlertTexts } from "./texts";
import { adminST } from "@/lib/admin/t";
import { dayDate } from "@/lib/attendance/format";
import { timeRange } from "@/lib/host/timings";
import { slotShort } from "@/lib/trials/rules";

/**
 * S8 · Sending alerts. Always on the server, always after the database call that caused it has returned, never
 * blocking the screen: the work runs in `after()` (once the reply has gone), waits a few seconds so a 5-second Undo
 * cancels it, then asks the database who gets what (the database decides, with the origin guard and the one-a-day
 * rules), sends, and reports delivered / gone phones back. Failures go to Sentry, scrubbed; nothing is retried.
 */

type Locale = "en" | "hi";
const textsCache = new Map<Locale, AlertTexts & TrialAlertTexts & FollowAlertTexts>();

async function alertTexts(locale: Locale): Promise<AlertTexts & TrialAlertTexts & FollowAlertTexts> {
  const hit = textsCache.get(locale);
  if (hit) return hit;
  const messages = (await import(`../../../messages/${locale}.json`)).default as { push: AlertTexts & TrialAlertTexts & FollowAlertTexts };
  textsCache.set(locale, messages.push);
  return messages.push;
}

type Intent = { profile: string; build: (t: AlertTexts & TrialAlertTexts & FollowAlertTexts, locale: Locale) => PushPayload };

async function deliver(intents: Intent[], sender: PushSender, env: NodeJS.ProcessEnv): Promise<void> {
  if (!intents.length) return;
  const db = createSupabaseAdmin(env);
  const profiles = [...new Set(intents.map((i) => i.profile))];
  const { data, error } = await db.rpc("system_push_targets", { p_profiles: profiles, p_origin: pushOrigin(env) });
  if (error) throw new Error(`push targets: ${error.code}`);
  const targets = (data ?? []) as Array<{ profile_id: string; endpoint: string; p256dh: string; auth: string; locale: string }>;
  const ok: string[] = [];
  const gone: string[] = [];
  // S10c Part G: refusals used to vanish. Now counted, and reported with the status code + push service host only.
  const refused: Array<{ status?: number; reason?: string; host: string }> = [];
  await Promise.all(
    targets.flatMap((target) =>
      intents
        .filter((i) => i.profile === target.profile_id)
        .map(async (i) => {
          const loc: Locale = target.locale === "hi" ? "hi" : "en";
          const payload = i.build(await alertTexts(loc), loc);
          const r = await sender.sendDetailed(target, payload, target.profile_id);
          if (r.outcome === "ok") ok.push(target.endpoint);
          else if (r.outcome === "gone") gone.push(target.endpoint);
          else refused.push({ status: r.status, reason: r.reason, host: pushHost(target.endpoint) });
        }),
    ),
  );
  if (ok.length || gone.length) await db.rpc("system_push_result", { p_ok: ok, p_gone: [...new Set(gone)] });
  if (refused.length) {
    await db.rpc("system_push_count", { p_event: "push_failed", p_n: refused.length });
    const first = refused[0]!;
    getErrorReporter().capture(new ReportLine(pushRefusalLine(first)), { area: "push", count: refused.length });
  }
}

/** The one standard line for a push refusal: status, the service's reason word, its host. Never an endpoint or key. */
export function pushRefusalLine(r: { status?: number; reason?: string; host: string }): string {
  return `push refused: ${r.status ?? "no status"} ${r.reason ?? "no reason"} by ${r.host}`;
}

/** The push service's host only (web.push.apple.com, fcm.googleapis.com …): never the phone's own path. */
export function pushHost(endpoint: string): string {
  try {
    return new URL(endpoint).host;
  } catch {
    return "unknown";
  }
}

/** Runs `work` after the reply, after the Undo window (`wait` false = at once). Safe to call anywhere on the server; never throws. */
export function pushLater(work: (sender: PushSender, env: NodeJS.ProcessEnv) => Promise<void>, env: NodeJS.ProcessEnv = process.env, wait = true): void {
  const sender = pushSender(env);
  if (!sender) return;
  const run = async () => {
    try {
      const ms = wait ? pushDelayMs(env) : 0;
      if (ms) await new Promise((r) => setTimeout(r, ms));
      await work(sender, env);
    } catch (e) {
      getErrorReporter().capture(e instanceof Error ? e : new Error("push failed"), { area: "push" });
    }
  };
  try {
    after(run);
  } catch {
    void run();
  }
}

/**
 * S-AUDIT 2a · a report or a complaint was saved: one alert to every admin phone with alerts on, at once, at any hour.
 * `id` only keeps two alerts apart (R-12, G-0004); it is not shown. If it can't be sent, the count in Admin still shows.
 */
export function pushAdminsNow(id: string): void {
  pushLater(
    async (sender, env) => {
      const { data, error } = await createSupabaseAdmin(env).rpc("system_push_admins");
      if (error) throw new Error(`push admins: ${error.code}`);
      const payload = adminAlert({ title: adminST("alert.title"), body: adminST("alert.body") }, id);
      await deliver(((data ?? []) as string[]).map((profile) => ({ profile, build: () => payload })), sender, env);
    },
    process.env,
    false,
  );
}

/** A host saved marks for a class on a date. Present / Present→Absent alerts to linked parents (database rules). */
export function pushAttendanceLater(actor: string, batch: string, date: string, enrollments: string[]): void {
  if (!enrollments.length) return;
  pushLater(async (sender, env) => {
    const db = createSupabaseAdmin(env);
    const { data, error } = await db.rpc("system_push_attendance", { p_actor: actor, p_batch: batch, p_date: date, p_enrollments: enrollments });
    if (error) throw new Error(`push attendance: ${error.code}`);
    const rows = (data ?? []) as Array<{ profile_id: string; kind: "present" | "absent"; enrollment_id: string; child: string | null; class: string; marked_at: string }>;
    await deliver(
      rows.map((r) => ({
        profile: r.profile_id,
        build: (t) => attendanceAlert(t, { kind: r.kind, enrollment: r.enrollment_id, date, child: r.child, className: r.class, markedAt: r.marked_at }),
      })),
      sender,
      env,
    );
  });
}

/**
 * S13c · marks saved in a second class: at most the day's one "present" alert (same key as the normal class), never
 * "absent". The database sends nothing unless the class is today; `today` only words and tags the alert.
 */
export function pushSlotLater(actor: string, slot: string, today: string, enrollments: string[]): void {
  if (!enrollments.length) return;
  pushLater(async (sender, env) => {
    const db = createSupabaseAdmin(env);
    const { data, error } = await db.rpc("system_push_attendance_slot", { p_actor: actor, p_slot: slot, p_enrollments: enrollments });
    if (error) throw new Error(`push slot: ${error.code}`);
    const rows = (data ?? []) as Array<{ profile_id: string; enrollment_id: string; child: string | null; class: string; marked_at: string }>;
    await deliver(
      rows.map((r) => ({
        profile: r.profile_id,
        build: (t) => attendanceAlert(t, { kind: "present", enrollment: r.enrollment_id, date: today, child: r.child, className: r.class, markedAt: r.marked_at }),
      })),
      sender,
      env,
    );
  });
}

/** A parent sent Running late / Absent today / On leave. One alert to the host (never the reason). */
export function pushNoticeLater(actor: string, notice: string): void {
  pushLater(async (sender, env) => {
    const db = createSupabaseAdmin(env);
    const { data, error } = await db.rpc("system_push_notice", { p_actor: actor, p_notice: notice });
    if (error) throw new Error(`push notice: ${error.code}`);
    const rows = (data ?? []) as Array<{ profile_id: string; kind: "late" | "absent" | "leave"; child: string | null; class: string }>;
    await deliver(rows.map((r) => ({ profile: r.profile_id, build: (t) => noticeAlert(t, { notice, kind: r.kind, child: r.child, className: r.class }) })), sender, env);
  });
}

/** A host sent a message (S8 Part B). The first 120 characters to each parent on the app. */
export function pushMessageLater(actor: string, message: string): void {
  pushLater(async (sender, env) => {
    const db = createSupabaseAdmin(env);
    const { data, error } = await db.rpc("system_push_message", { p_actor: actor, p_message: message });
    if (error) throw new Error(`push message: ${error.code}`);
    const rows = (data ?? []) as Array<{ profile_id: string; enrollment_id: string; body: string }>;
    await deliver(rows.map((r) => ({ profile: r.profile_id, build: (t) => messageAlert(t, { message, enrollment: r.enrollment_id, body: r.body }) })), sender, env);
  });
}

/** S10 · a trial request was made (→ host) or answered (→ requester). The database decides who and only once. */
export function pushTrialLater(actor: string, trial: string): void {
  pushLater(async (sender, env) => {
    const db = createSupabaseAdmin(env);
    const { data, error } = await db.rpc("system_push_trial", { p_actor: actor, p_trial: trial });
    if (error) throw new Error(`push trial: ${error.code}`);
    const rows = (data ?? []) as Array<{ profile_id: string; kind: "new" | "accepted" | "declined"; child: string | null; class: string; host: string | null; slot_date: string; slot_start: string }>;
    await deliver(
      rows.map((r) => ({
        profile: r.profile_id,
        build: (t, loc) => trialAlert(t, { trial, kind: r.kind, className: r.class, host: r.host, when: slotShort({ date: r.slot_date, start: r.slot_start }, loc) }),
      })),
      sender,
      env,
    );
  });
}

/**
 * S13g1 · the host changed a class day (cancel, holiday, new time, back on, class or page closed). After the Undo
 * window the database looks at every accepted trial still to come on this host's pages and returns only those whose
 * day differs from what the person was last told: Undo sends nothing, and the same change is never sent twice.
 */
export function pushTrialChangesLater(actor: string): void {
  pushLater(async (sender, env) => {
    const db = createSupabaseAdmin(env);
    const { data, error } = await db.rpc("system_push_trial_changes", { p_actor: actor });
    if (error) throw new Error(`push trial changes: ${error.code}`);
    const rows = (data ?? []) as Array<{ profile_id: string; trial: string; kind: "off" | "time" | "back"; class: string; slot_date: string; slot_start: string }>;
    await deliver(
      rows.map((r) => ({
        profile: r.profile_id,
        build: (t, loc) => trialChangeAlert(t, { trial: r.trial, kind: r.kind, className: r.class, when: r.kind === "off" ? dayDate(r.slot_date, loc) : `${dayDate(r.slot_date, loc)}, ${timeRange(r.slot_start)}` }),
      })),
      sender,
      env,
    );
  });
}

/**
 * S11a Part F · a followed kitchen published a drop (drop = its id) or tapped "Tell followers" (drop = null). The
 * database picks followers whose alerts are on and who haven't had one from this kitchen today (≤ 1 a day).
 */
export function pushFollowLater(actor: string, business: string, drop: string | null): void {
  pushLater(async (sender, env) => {
    const db = createSupabaseAdmin(env);
    const { data, error } = await db.rpc("system_push_follow", { p_actor: actor, p_business: business, p_drop: drop });
    if (error) throw new Error(`push follow: ${error.code}`);
    const rows = (data ?? []) as Array<{ profile_id: string; kitchen: string; code: string; drop_name: string | null; order_by: string | null }>;
    await deliver(
      rows.map((r) => ({
        profile: r.profile_id,
        build: (t, loc) => followAlert(t, { kitchen: r.kitchen, code: r.code, drop: r.drop_name, orderBy: r.order_by ? dayMonthTime(r.order_by, loc) : null }),
      })),
      sender,
      env,
    );
  });
}

/** "22 Dec, 6 PM" in India time (en) / Hindi month names (hi). */
function dayMonthTime(at: string, loc: Locale): string {
  return new Intl.DateTimeFormat(loc === "hi" ? "hi-IN" : "en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" }).format(new Date(at));
}
