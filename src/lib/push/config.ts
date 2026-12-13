/**
 * S8 · Phone alerts (Web Push) settings. Server-side reads; the public key and the mode reach the phone as props, so
 * nothing about push is baked into the build.
 *   real — VAPID keys set: alerts go out through the phone's push service (Apple / Google / Mozilla), encrypted.
 *   fake — no keys and a local Supabase (dev, CI): the phone side pretends, the server writes each alert to a file.
 *   off  — no keys on a hosted database: everything else works; the switch says "Phone alerts aren't set up yet".
 */
import { SUPPORT_EMAIL } from "@/lib/society";
import { isLocalSupabase } from "@/lib/supabase/config";
import { CANONICAL_ORIGIN_VALUE } from "@/lib/origin";

export type PushMode = "real" | "fake" | "off";

export const CANONICAL_PUSH_ORIGIN = CANONICAL_ORIGIN_VALUE;

export function vapidPublicKey(env: NodeJS.ProcessEnv = process.env): string | null {
  const k = env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
  return k && /^[A-Za-z0-9_-]{80,100}$/.test(k) ? k : null;
}

export function pushMode(env: NodeJS.ProcessEnv = process.env): PushMode {
  if (env.PUSH_ALERTS === "off") return "off";
  if (vapidPublicKey(env) && env.VAPID_PRIVATE_KEY?.trim()) return "real";
  return isLocalSupabase(env.SUPABASE_URL) ? "fake" : "off";
}

/**
 * The origin stored with each phone's subscription and the only origin a deployment sends to. Previews and
 * Production share one database, so a preview must never reach a Production phone (and the other way round).
 * Production → the canonical address · preview → its branch address (stable across commits) · local → localhost.
 */
export function pushOrigin(env: NodeJS.ProcessEnv = process.env): string {
  if (env.VERCEL_ENV === "production") return CANONICAL_PUSH_ORIGIN;
  const host = (env.VERCEL_BRANCH_URL || env.VERCEL_URL || "").trim().toLowerCase();
  if (env.VERCEL_ENV === "preview" && /^[a-z0-9.-]+$/.test(host)) return `https://${host}`;
  return `http://localhost:${/^\d{2,5}$/.test(env.PORT ?? "") ? env.PORT : "3000"}`;
}

/** The subject web-push sends to the push services (they may write to it). Falls back to the support email. */
export function vapidSubject(env: NodeJS.ProcessEnv = process.env): string {
  const s = env.VAPID_SUBJECT?.trim();
  return s && /^(mailto:|https:\/\/)/.test(s) ? s : `mailto:${SUPPORT_EMAIL}`;
}

/** Seconds a host's tap waits before its alert goes out, so the 5-second Undo cancels it. */
export function pushDelayMs(env: NodeJS.ProcessEnv = process.env): number {
  const n = Number(env.PUSH_DELAY_MS);
  return Number.isFinite(n) && n >= 0 && n <= 20_000 ? n : 6_000;
}
