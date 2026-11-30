/**
 * Phone sign-in events, kept as DAILY COUNTS ONLY (private.phone_event_count): never a number, an IP
 * or a user id. Used to tune Firebase's reCAPTCHA SMS-defense threshold and spot abuse.
 */
export const SERVER_PHONE_EVENTS = [
  "token_ok",
  "token_rejected",
  "token_stale",
  "phone_mismatch",
  "token_reused",
  "throttled_ip",
  "throttled_number",
  "bridge_failed",
] as const;

/** Reported by the browser (Firebase answers the browser directly, so only it knows). */
export const CLIENT_PHONE_EVENTS = [
  "sms_sent",
  "send_blocked",
  "send_quota",
  "send_too_many",
  "send_network",
  "send_other",
  "code_wrong",
  "code_expired",
  "code_limit",
] as const;

export type ServerPhoneEvent = (typeof SERVER_PHONE_EVENTS)[number];
export type ClientPhoneEvent = (typeof CLIENT_PHONE_EVENTS)[number];
export type PhoneEvent = ServerPhoneEvent | ClientPhoneEvent;

export function isClientPhoneEvent(v: unknown): v is ClientPhoneEvent {
  return typeof v === "string" && (CLIENT_PHONE_EVENTS as readonly string[]).includes(v);
}

/** Passkey events (S2b), same daily-counts-only table. Server-side outcomes: */
export const SERVER_PASSKEY_EVENTS = ["pk_registered", "pk_register_failed", "pk_signin_ok", "pk_signin_failed", "pk_removed"] as const;
/** Only the browser knows these (prompt shown/dismissed, Face ID cancelled, device refused). */
export const CLIENT_PASSKEY_EVENTS = ["pk_offer_shown", "pk_offer_accepted", "pk_offer_dismissed", "pk_signin_cancelled", "pk_signin_failed", "pk_register_failed"] as const;

export type ServerPasskeyEvent = (typeof SERVER_PASSKEY_EVENTS)[number];
export type ClientPasskeyEvent = (typeof CLIENT_PASSKEY_EVENTS)[number];
/** Completed sign-ins by method (S3b dashboard). Passkeys use pk_signin_ok. */
export const SIGNIN_EVENTS = ["signin_phone", "signin_email", "signin_google"] as const;
export type SigninEvent = (typeof SIGNIN_EVENTS)[number];

export type AuthEvent = PhoneEvent | ServerPasskeyEvent | ClientPasskeyEvent | SigninEvent;

/** Events the browser may report through /api/auth/phone-event. */
export function isClientAuthEvent(v: unknown): v is ClientPhoneEvent | ClientPasskeyEvent {
  return isClientPhoneEvent(v) || (typeof v === "string" && (CLIENT_PASSKEY_EVENTS as readonly string[]).includes(v));
}
