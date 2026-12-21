import "server-only";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { openOtp, sealOtp } from "./sms-crypto";

/**
 * Server-only access to private.sms_challenge through the four service_role functions
 * (supabase/migrations/…_s2_core.sql §6). Never logs numbers or codes.
 */
export type ChallengeKind = "sms" | "phone_change";

/** provider_ref for codes stashed in Firebase mode: nothing was sent; only bridgePhone may release it. */
export const TOKEN_REF = "token";

/** Encryption secret from env: SMS_CHALLENGE_KEY if set, otherwise derived from SEND_SMS_HOOK_SECRET. */
function keySecret(): string {
  const s = process.env.SMS_CHALLENGE_KEY || process.env.SEND_SMS_HOOK_SECRET;
  if (!s) throw new Error("SEND_SMS_HOOK_SECRET is not set");
  return s;
}

/**
 * S12b F2/F3 · bridgePhone calls this (after checking the Firebase token) just before it asks Supabase for a code.
 * The hook keeps a code only if it can take this mark (30 s, single use).
 */
export async function expectChallenge(phone: string, kind: ChallengeKind): Promise<void> {
  const { error } = await createSupabaseAdmin().rpc("sms_expect_put", { p_phone: phone, p_kind: kind });
  if (error) throw new Error(`sms_expect_put failed: ${error.code}`);
}

/** The hook's side: true once per expectChallenge, within 30 s. */
export async function takeExpected(phone: string, kind: ChallengeKind): Promise<boolean> {
  const { data, error } = await createSupabaseAdmin().rpc("sms_expect_take", { p_phone: phone, p_kind: kind });
  return !error && data === true;
}

/** Called by the Send SMS Hook after the provider has sent its own code. */
export async function stashChallenge(phone: string, kind: ChallengeKind, supabaseOtp: string, providerRef: string): Promise<void> {
  const { error } = await createSupabaseAdmin().rpc("sms_challenge_put", {
    p_phone: phone,
    p_kind: kind,
    p_cipher: sealOtp(keySecret(), supabaseOtp),
    p_ref: providerRef,
  });
  if (error) throw new Error(`sms_challenge_put failed: ${error.code}`);
}

export type Challenge = { providerRef: string; supabaseOtp: string };

/**
 * null = no live challenge for this number. That's normal for Supabase test numbers (they never reach
 * the hook); for a real number it means the code expired, was used, or had 5 wrong tries.
 */
export async function readChallenge(phone: string, kind: ChallengeKind): Promise<Challenge | null> {
  const { data } = await createSupabaseAdmin().rpc("sms_challenge_get", { p_phone: phone, p_kind: kind });
  const row = (Array.isArray(data) ? data[0] : null) as { otp_cipher: string; provider_ref: string } | undefined;
  if (!row) return null;
  const otp = openOtp(keySecret(), row.otp_cipher);
  if (!otp) {
    await clearChallenge(phone);
    return null;
  }
  return { providerRef: row.provider_ref, supabaseOtp: otp };
}

/** Returns tries left; 0 means the challenge is gone (5 wrong codes). */
export async function countWrongAttempt(phone: string): Promise<number> {
  const { data } = await createSupabaseAdmin().rpc("sms_challenge_wrong", { p_phone: phone });
  return typeof data === "number" ? data : 0;
}

export async function clearChallenge(phone: string): Promise<void> {
  await createSupabaseAdmin().rpc("sms_challenge_clear", { p_phone: phone });
}
