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
