"use server";

import { cookies, headers } from "next/headers";
import { getLocale } from "next-intl/server";
import type { PushSub } from "@/lib/adapters/push";
import { accountOrGuest } from "@/lib/auth/guard";
import { CONSENT_VERSION } from "@/lib/consent";
import { isPushEndpoint, pushOrigin } from "@/lib/push/config";
import { PUSH_COOKIE } from "@/lib/push/cookie";
import { createSupabaseServer } from "@/lib/supabase/server";

/**
 * S8 · The one Alerts switch, for this phone. On = this phone's subscription is saved for the signed-in person (with
 * this deployment's origin) and the account-level "alerts" choice is logged as on (it's the same choice as in
 * Profile → Your choices). Off = this phone's row is deleted; the account choice is left as it is.
 * The row id goes in an httpOnly cookie so sign-out can remove it without any script on the phone.
 */
const ENDPOINT = /^https:\/\/\S{10,990}$/;
const KEY = /^[A-Za-z0-9_=-]{8,200}$/;

export type AlertsResult = { ok: true } | { ok: false; problem: "signed_out" | "invalid" | "failed" };

async function cookieOptions() {
  const h = await headers();
  const secure = h.get("x-forwarded-proto") === "https" || (h.get("origin") ?? "").startsWith("https://");
  return { path: "/", sameSite: "lax" as const, secure, httpOnly: true, maxAge: 60 * 60 * 24 * 400 };
}

export async function alertsOn(sub: PushSub): Promise<AlertsResult> {
  try {
    if (!sub || !ENDPOINT.test(sub.endpoint) || !isPushEndpoint(sub.endpoint) || !KEY.test(sub.p256dh) || !KEY.test(sub.auth)) return { ok: false, problem: "invalid" };
    const account = await accountOrGuest();
    if (!account) return { ok: false, problem: "signed_out" };
    const supabase = await createSupabaseServer();
    const { data, error } = await supabase.rpc("push_subscribe", { p_endpoint: sub.endpoint, p_p256dh: sub.p256dh, p_auth: sub.auth, p_origin: pushOrigin() });
    if (error) return { ok: false, problem: error.code === "22023" ? "invalid" : "failed" };
    if (!account.consents.some((c) => c.purpose === "alerts" && c.granted)) {
      const locale = (await getLocale()) === "hi" ? "hi" : "en";
      await supabase.from("consent").insert({ purpose: "alerts", granted: true, text_version: CONSENT_VERSION, locale });
    }
    (await cookies()).set(PUSH_COOKIE, String(data), await cookieOptions());
    return { ok: true };
  } catch {
    return { ok: false, problem: "failed" };
  }
}

export async function alertsOff(endpoint: string): Promise<AlertsResult> {
  try {
    if (!ENDPOINT.test(endpoint)) return { ok: false, problem: "invalid" };
    if (!(await accountOrGuest())) return { ok: false, problem: "signed_out" };
    const supabase = await createSupabaseServer();
    const { error } = await supabase.rpc("push_unsubscribe", { p_endpoint: endpoint });
    if (error) return { ok: false, problem: "failed" };
    (await cookies()).delete(PUSH_COOKIE);
    return { ok: true };
  } catch {
    return { ok: false, problem: "failed" };
  }
}

/** Is this phone on for the signed-in person (and is their account-level alerts choice on)? */
export async function alertsDeviceOn(endpoint: string): Promise<boolean> {
  try {
    if (!ENDPOINT.test(endpoint)) return false;
    const account = await accountOrGuest();
    if (!account || !account.consents.some((c) => c.purpose === "alerts" && c.granted)) return false;
    const supabase = await createSupabaseServer();
    const { data, error } = await supabase.rpc("push_device_on", { p_endpoint: endpoint });
    return !error && data === true;
  } catch {
    return false;
  }
}

/** S10c Part D: on (mine + choice on) · other (another account on this phone has its alerts) · off. */
export async function alertsDeviceState(endpoint: string): Promise<"on" | "other" | "off"> {
  try {
    if (!ENDPOINT.test(endpoint)) return "off";
    const account = await accountOrGuest();
    if (!account) return "off";
    const supabase = await createSupabaseServer();
    const { data, error } = await supabase.rpc("push_device_state", { p_endpoint: endpoint });
    if (error) return "off";
    if (data === "other") return "other";
    return data === "mine" && account.consents.some((c) => c.purpose === "alerts" && c.granted) ? "on" : "off";
  } catch {
    return "off";
  }
}

export type TestAlertResult =
  | { ok: true }
  | {
      ok: false;
      problem: "signed_out" | "not_on" | "limit" | "refused" | "gone" | "failed";
      code?: number;
      /** The push service's reason word (Apple "BadJwtToken" …), never its body. */
      reason?: string;
      /** Push fix (14 Dec): does this deployment's private key belong to its public key? A word, never a key. */
      keys?: "match" | "mismatch" | "unreadable" | "missing";
      /** Was VAPID_SUBJECT malformed (and replaced by the support email)? */
      subject?: "set" | "replaced" | "default";
    };

/**
 * S10c Part D: "Send me a test alert". To THIS phone only (the database returns the caller's own row for this
 * endpoint), at most 5 a day, fixed words with no data in them. Sent now (no Undo wait) so the screen can say what
 * the phone's push service answered: the proof the 13 Dec "alert FAIL" lacked.
 */
export async function sendTestAlert(endpoint: string): Promise<TestAlertResult> {
  try {
    if (!ENDPOINT.test(endpoint)) return { ok: false, problem: "not_on" };
    const account = await accountOrGuest();
    if (!account) return { ok: false, problem: "signed_out" };
    const [{ pushSender, vapidKeysMatch, WebPushSender }, { testAlert }] = await Promise.all([import("@/lib/adapters/push/server"), import("@/lib/push/texts")]);
    const sender = pushSender();
    if (!sender) return { ok: false, problem: "failed", reason: "NotSetUp" };
    const supabase = await createSupabaseServer();
    const { data, error } = await supabase.rpc("push_test_target", { p_endpoint: endpoint });
    if (error) return { ok: false, problem: error.code === "54000" ? "limit" : error.code === "P0002" ? "not_on" : "failed" };
    const target = data as { endpoint: string; p256dh: string; auth: string };
    const locale = account.profile.locale === "hi" ? "hi" : "en";
    const messages = (await import(`../../../messages/${locale}.json`)).default as { push: { testTitle: string; testBody: string } };
    const r = await sender.sendDetailed(target, testAlert(messages.push), account.profile.id);
    await supabase.rpc("push_test_result", { p_endpoint: target.endpoint, p_outcome: r.outcome });
    if (r.outcome === "ok") return { ok: true };
    if (r.outcome === "gone") {
      (await cookies()).delete(PUSH_COOKIE);
      return { ok: false, problem: "gone", code: r.status, reason: r.reason };
    }
    const [{ getErrorReporter, ReportLine }, { pushHost, pushRefusalLine }, { vapidSubjectStatus }] = await Promise.all([
      import("@/lib/adapters/errors"),
      import("@/lib/push/send"),
      import("@/lib/push/config"),
    ]);
    // Only in the fake (dev / CI) is there no real key pair to check.
    const keys = sender instanceof WebPushSender ? vapidKeysMatch() : "match";
    const subject = vapidSubjectStatus();
    getErrorReporter().capture(new ReportLine(`test ${pushRefusalLine({ status: r.status, reason: r.reason, host: pushHost(target.endpoint) })}`), { area: "push", keys, subject });
    return { ok: false, problem: "refused", code: r.status, reason: r.reason, keys, subject };
  } catch {
    return { ok: false, problem: "failed" };
  }
}
