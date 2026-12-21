/**
 * Passkeys (Face ID / fingerprint) — pure helpers, unit-tested, safe to import anywhere.
 * ARCHITECTURE.md §1: Supabase Passkeys (beta). RP ID = aanganhaat.com (production only, from 21 Dec 2026; was aangan-haat.vercel.app).
 *
 * Server env PASSKEYS = off (default) | allowlist | on.
 *   off       every passkey screen is hidden (previews always run with off)
 *   allowlist only the Supabase user IDs in PASSKEYS_ALLOWLIST are offered / may register;
 *             the sign-in button shows for everyone (anyone without a passkey just falls back)
 *   on        everyone
 */
export type PasskeyMode = "off" | "allowlist" | "on";

export function passkeyMode(env: Record<string, string | undefined> = process.env): PasskeyMode {
  const v = (env.PASSKEYS ?? "").trim().toLowerCase();
  return v === "on" || v === "allowlist" ? v : "off";
}

/** May this signed-in user be offered / register / manage passkeys? */
export function passkeysAllowedFor(userId: string | null | undefined, env: Record<string, string | undefined> = process.env): boolean {
  const mode = passkeyMode(env);
  if (mode === "off" || !userId) return false;
  if (mode === "on") return true;
  const list = (env.PASSKEYS_ALLOWLIST ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  return list.includes(userId.toLowerCase());
}

/** Is the "Sign in with Face ID / fingerprint" button offered on /signin at all? */
export function passkeySignInOffered(env: Record<string, string | undefined> = process.env): boolean {
  return passkeyMode(env) !== "off";
}

/**
 * Device hint: a plain (non-httpOnly) cookie with no personal data. Set after a successful
 * registration or passkey sign-in on this device; cleared when the server says the passkey is gone.
 * Only decides button order on /signin. The Home Screen app keeps its own cookies, so it may lack it.
 */
export const PASSKEY_HINT_COOKIE = "ah_pk";

/** Friendly name stored with a passkey: a device TYPE only, never the raw user agent. Translated on display. */
export type PasskeyDevice = "iphone" | "ipad" | "android" | "computer";
export const PASSKEY_DEVICES: readonly PasskeyDevice[] = ["iphone", "ipad", "android", "computer"];

export function deviceFromUserAgent(ua: string | null | undefined): PasskeyDevice {
  const s = ua ?? "";
  if (/iPhone|iPod/i.test(s)) return "iphone";
  if (/iPad/i.test(s)) return "ipad";
  if (/Android/i.test(s)) return "android";
  return "computer";
}

export function isPasskeyDevice(v: unknown): v is PasskeyDevice {
  return typeof v === "string" && (PASSKEY_DEVICES as readonly string[]).includes(v);
}

/** Why a passkey step failed, in our own words (the UI picks one short line for each). */
export type PasskeyFailure =
  | "off" // flag off / not allowed for this user
  | "cancelled" // person dismissed the Face ID / fingerprint prompt, or it timed out
  | "unsupported" // device / browser can't
  | "not_found" // passkey removed on our side (still on the phone)
  | "already" // this device already has a passkey for this account
  | "limit" // 10 per account
  | "expired" // challenge older than 5 minutes
  | "rate_limited"
  | "signed_out"
  | "needs_code" // account has an authenticator app (admin): Supabase wants aal2 to add/remove passkeys
  | "failed"; // anything else (beta errors included)

/**
 * Supabase error code → our failure. The docs name `webauthn_credential_not_found` for a removed
 * passkey, but the auth server we tested (v2.198) answers `webauthn_verification_failed`: both mean
 * "this passkey isn't registered any more", so both clear the device hint.
 */
export function passkeyFailureFromSupabase(code: string | undefined, status?: number): PasskeyFailure {
  switch (code) {
    case "webauthn_credential_not_found":
    case "webauthn_verification_failed":
      return "not_found";
    case "webauthn_challenge_expired":
    case "webauthn_challenge_not_found":
      return "expired";
    case "too_many_passkeys":
      return "limit";
    case "webauthn_credential_exists":
      return "already";
    case "over_request_rate_limit":
      return "rate_limited";
    // "AAL2 session is required to manage passkeys when MFA is enabled" (S3a admins).
    case "insufficient_aal":
      return "needs_code";
    case "session_not_found":
    case "no_authorization":
      return "signed_out";
    default:
      if (status === 429) return "rate_limited";
      return "failed";
  }
}

/** Browser DOMException name → our failure. */
export function passkeyFailureFromBrowser(name: string | undefined): PasskeyFailure {
  switch (name) {
    case "NotAllowedError": // cancelled, timed out, or Face ID failed: the browser doesn't say which
    case "AbortError":
      return "cancelled";
    case "InvalidStateError":
      return "already";
    case "NotSupportedError":
    case "SecurityError":
      return "unsupported";
    default:
      return "failed";
  }
}

/** Short support code shown in small print (never personal data). */
export function supportCode(v: string | undefined): string | undefined {
  return v && /^[A-Za-z0-9_]{1,40}$/.test(v) ? v : undefined;
}

/** Supabase IDs we pass around (challenge, passkey). */
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Offer sheet: not again for 30 days after "Not now" (kept on the device). */
export const OFFER_SNOOZE_MS = 30 * 24 * 60 * 60 * 1000;
// v2: v1 snoozes were set by an iPhone auto-close, not by the person (29 Nov fix) — start fresh.
export const OFFER_SNOOZE_KEY = "aangan.pkOfferSnoozed.v2";

export function offerSnoozed(stored: string | null, now: number = Date.now()): boolean {
  const t = Number(stored);
  return Number.isFinite(t) && t > 0 && now - t < OFFER_SNOOZE_MS;
}

/**
 * The account label the phone shows in its passkey sheet and password manager (S3a polish):
 * "<first name> · Aangan Haat", or "Aangan Haat" when there's no usable name. Never a phone
 * number or email (Supabase fills `user.name` with one of those). `brand` comes from messages.
 */
export function passkeyAccountLabel(fullName: string | null | undefined, brand: string): string {
  const first = (fullName ?? "")
    .replace(/[\p{Cc}\p{Cf}]/gu, "")
    .trim()
    .split(/\s+/)[0]
    ?.slice(0, 32);
  // A "name" made only of digits or an email shape would leak contact details: drop it.
  if (!first || /^[+\d\s-]+$/.test(first) || first.includes("@")) return brand;
  return `${first} · ${brand}`;
}

/** Same options, with the label the phone shows replaced. user.id (what Supabase checks) is untouched. */
export function withAccountLabel(options: Record<string, unknown>, label: string): Record<string, unknown> {
  const user = options.user;
  if (!user || typeof user !== "object") return options;
  return { ...options, user: { ...(user as Record<string, unknown>), name: label, displayName: label } };
}
