import "server-only";
import { after } from "next/server";
import { getErrorReporter } from "@/lib/adapters/errors";
import { pushSender, type PushSender } from "@/lib/adapters/push/server";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { pushDelayMs, pushOrigin } from "./config";
import { attendanceAlert, messageAlert, noticeAlert, trialAlert, type AlertTexts, type PushPayload, type TrialAlertTexts } from "./texts";
import { slotShort } from "@/lib/trials/rules";

/**
 * S8 · Sending alerts. Always on the server, always after the database call that caused it has returned, never
 * blocking the screen: the work runs in `after()` (once the reply has gone), waits a few seconds so a 5-second Undo
 * cancels it, then asks the database who gets what (the database decides, with the origin guard and the one-a-day
 * rules), sends, and reports delivered / gone phones back. Failures go to Sentry, scrubbed; nothing is retried.
 */

type Locale = "en" | "hi";
const textsCache = new Map<Locale, AlertTexts & TrialAlertTexts>();

async function alertTexts(locale: Locale): Promise<AlertTexts & TrialAlertTexts> {
  const hit = textsCache.get(locale);
  if (hit) return hit;
  const messages = (await import(`../../../messages/${locale}.json`)).default as { push: AlertTexts & TrialAlertTexts };
  textsCache.set(locale, messages.push);
  return messages.push;
}

type Intent = { profile: string; build: (t: AlertTexts & TrialAlertTexts, locale: Locale) => PushPayload };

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
    getErrorReporter().capture(new Error(pushRefusalLine(first)), { area: "push", count: refused.length });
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

/** Runs `work` after the reply, after the Undo window. Safe to call anywhere on the server; never throws. */
export function pushLater(work: (sender: PushSender, env: NodeJS.ProcessEnv) => Promise<void>, env: NodeJS.ProcessEnv = process.env): void {
  const sender = pushSender(env);
  if (!sender) return;
  const run = async () => {
    try {
      const wait = pushDelayMs(env);
      if (wait) await new Promise((r) => setTimeout(r, wait));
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
