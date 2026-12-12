"use server";

import { cookies, headers } from "next/headers";
import { getLocale } from "next-intl/server";
import type { PushSub } from "@/lib/adapters/push";
import { accountOrGuest } from "@/lib/auth/guard";
import { CONSENT_VERSION } from "@/lib/consent";
import { pushOrigin } from "@/lib/push/config";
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
    if (!sub || !ENDPOINT.test(sub.endpoint) || !KEY.test(sub.p256dh) || !KEY.test(sub.auth)) return { ok: false, problem: "invalid" };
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
