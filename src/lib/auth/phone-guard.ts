import "server-only";
import { createHash, createHmac, hkdfSync } from "node:crypto";
import { after } from "next/server";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import type { AuthEvent } from "./phone-events";
import { hookSecretBytes } from "./webhook";

/**
 * Server-side helpers for phone sign-in: throttling, single-use tokens, event counts.
 * Throttle keys are HMAC hashes (key derived from the hook secret), so the database never holds
 * a raw IP address or phone number. Nothing here logs numbers, IPs or tokens.
 */
function hashKeyBytes(): Buffer {
  const s = process.env.SMS_CHALLENGE_KEY || process.env.SEND_SMS_HOOK_SECRET;
  if (!s) throw new Error("SEND_SMS_HOOK_SECRET is not set");
  return Buffer.from(hkdfSync("sha256", hookSecretBytes(s), Buffer.alloc(0), "aangan-throttle-v1", 32));
}

export function throttleKey(raw: string): string {
  return createHmac("sha256", hashKeyBytes()).update(raw).digest("hex").slice(0, 32);
}

/** true = allowed. If the database can't answer, allow (sign-in must not die with the throttle), and count it. */
export async function allow(bucket: string, raw: string, limit: number, windowSeconds: number): Promise<boolean> {
  const { data, error } = await createSupabaseAdmin().rpc("rate_limit_hit", {
    p_bucket: bucket,
    p_key_hash: throttleKey(raw),
    p_limit: limit,
    p_window_seconds: windowSeconds,
  });
  if (error) return true;
  return data !== false;
}

/** true = first use. Fails closed: if the database can't answer, the token is not accepted. */
export async function claimToken(idToken: string): Promise<boolean> {
  const hash = createHash("sha256").update(idToken).digest("hex");
  const { data, error } = await createSupabaseAdmin().rpc("phone_token_claim", { p_token_hash: hash });
  return !error && data === true;
}

/** Daily count only (private.auth_event_count). */
export async function countEvent(event: AuthEvent): Promise<void> {
  await createSupabaseAdmin().rpc("auth_event_bump", { p_event: event });
}

/**
 * Same count, written AFTER the response has gone (next/server `after`), so a sign-in never waits
 * on a counter. Counts never blocked anything and failures were already ignored; outside a request
 * (no `after` scope) it simply fires without waiting.
 */
export function countEventLater(event: AuthEvent): Promise<void> {
  const write = () => countEvent(event).catch(() => undefined);
  try {
    after(write);
  } catch {
    void write();
  }
  return Promise.resolve();
}

/** The caller's IP as Vercel reports it (first x-forwarded-for hop). Only ever hashed. */
export function clientIp(h: Headers): string {
  const fwd = h.get("x-forwarded-for")?.split(",")[0]?.trim();
  return fwd || h.get("x-real-ip") || "unknown";
}
