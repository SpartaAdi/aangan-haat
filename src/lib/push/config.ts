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

/**
 * A subject Apple accepts: `mailto:name@domain.tld` with no spaces or brackets, or a real `https://` address (not
 * localhost, not an IP-less single word). Apple answers 403 BadJwtToken to anything looser.
 */
export function validVapidSubject(s: string | undefined): boolean {
  if (!s || /\s/.test(s)) return false;
  if (s.startsWith("mailto:")) return /^mailto:[^@<>"(),;:]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/i.test(s);
  if (!s.startsWith("https://")) return false;
  try {
    const host = new URL(s).hostname;
    return host.includes(".") && host !== "localhost" && !host.endsWith(".localhost") && !/^[\d.]+$/.test(host);
  } catch {
    return false;
  }
}

/** The subject web-push sends to the push services (they may write to it). Falls back to the support email. */
export function vapidSubject(env: NodeJS.ProcessEnv = process.env): string {
  const s = env.VAPID_SUBJECT?.trim();
  return s && validVapidSubject(s) ? s : `mailto:${SUPPORT_EMAIL}`;
}

/** set = VAPID_SUBJECT is used · replaced = it was malformed, the support email went instead · default = not set. */
export function vapidSubjectStatus(env: NodeJS.ProcessEnv = process.env): "set" | "replaced" | "default" {
  const s = env.VAPID_SUBJECT?.trim();
  return !s ? "default" : validVapidSubject(s) ? "set" : "replaced";
}

/** Seconds a host's tap waits before its alert goes out, so the 5-second Undo cancels it. */
export function pushDelayMs(env: NodeJS.ProcessEnv = process.env): number {
  const n = Number(env.PUSH_DELAY_MS);
  return Number.isFinite(n) && n >= 0 && n <= 20_000 ? n : 6_000;
}

/**
 * S12b F6 · the push services a browser really hands out (Apple, Google/FCM, Mozilla, Microsoft). Anything else is
 * refused before it is stored, so the server never sends a request to an address a caller made up. Fake mode (dev, CI)
 * also accepts the fake adapter's own address.
 */
const PUSH_HOSTS = [/^web\.push\.apple\.com$/, /^fcm\.googleapis\.com$/, /^android\.googleapis\.com$/, /^updates\.push\.services\.mozilla\.com$/, /^[a-z0-9-]+\.notify\.windows\.com$/];

export function isPushEndpoint(endpoint: unknown, mode: PushMode = pushMode()): boolean {
  if (typeof endpoint !== "string" || endpoint.length > 1000) return false;
  let u: URL;
  try {
    u = new URL(endpoint);
  } catch {
    return false;
  }
  if (u.protocol !== "https:" || u.port || u.username || u.password) return false;
  if (mode === "fake" && u.hostname === "push.example.invalid") return true;
  return PUSH_HOSTS.some((h) => h.test(u.hostname));
}
