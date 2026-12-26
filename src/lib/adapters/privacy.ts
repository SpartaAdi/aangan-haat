/**
 * Privacy scrubber shared by analytics and error reports.
 * CLAUDE.md rule 7 / ARCHITECTURE.md §1: no child data is ever sent to a vendor.
 * Also strips flat numbers, phones, emails, names and free text.
 */

// S6a: attendance fields too (status, reason, session date, days, enrolment / batch ids, marks).
// S6b: parent notices and make-ups (notice id / kind fields, leave dates from / to, seen, is_makeup). The one event
// that needs a kind sends it as plain `kind` (notice_sent: late | absent | leave) — nothing else.
// S8: host messages and phone alerts (message body, push endpoint and its keys, cancelled days / holidays).
const BLOCKED_KEY =
  /^q$|query|search|term|child|kid|student|age_?band|flat|phone|mobile|email|name|address|note|text|message|upi|vpa|attend|status|reason|absent|present|session|date|days?$|days_|enrol|batch|mark|sick|travel|notice|makeup|make_up|leave|(^|_)late|(^|_)from|(^|_)to$|seen|body|endpoint|p256|auth$|subscri|holiday|cancel/i;
const PHONE = /(\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}/g;
const EMAIL = /[^\s@]+@[^\s@]+\.[^\s@]+/g;
const FLAT = /\b[AB]\d{1,2}-\d{2,4}\b/gi;
// A calendar date next to anything about a student = a schedule; dates never leave the phone (S6a).
const DATE = /\b\d{4}-\d{2}-\d{2}\b/g;
const UUID_ANY = /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi;

/** Removes contact details and flat numbers from a free string (e.g. an error message). */
export function scrubString(value: string): string {
  return value
    .replace(EMAIL, "[EMAIL]")
    .replace(UUID_ANY, "[ID]")
    .replace(DATE, "[DATE]")
    .replace(PHONE, "[PHONE]")
    .replace(FLAT, "[FLAT]");
}

type Primitive = string | number | boolean | null;
export type SafeProps = Record<string, Primitive>;

/**
 * Keeps only primitive values whose key is not personal. Strings are scrubbed.
 * Nested objects/arrays are dropped: analytics should only ever get flat, coarse facts.
 */
export function sanitizeProps(props: Record<string, unknown> = {}): SafeProps {
  const out: SafeProps = {};
  for (const [key, value] of Object.entries(props)) {
    if (BLOCKED_KEY.test(key)) continue;
    if (value === null || typeof value === "number" || typeof value === "boolean") out[key] = value;
    else if (typeof value === "string") out[key] = scrubString(value);
  }
  return out;
}

/**
 * "from" is the first day of a child's leave (S6b), so sanitizeProps drops it everywhere. Two usage counts may say
 * where a tap happened, in one of these fixed words and nothing else (Aditya, 26 Dec 2026, R3a).
 */
const FROM_WORDS: Record<string, readonly string[]> = {
  fee_marked: ["fees", "today", "card"],
  trial_requested: ["link", "app", "unknown"],
};

/** What a usage count may carry: sanitizeProps, plus the approved word for "from". */
export function eventProps(event: string, props: Record<string, unknown> = {}): SafeProps {
  const out = sanitizeProps(props);
  const from = props.from;
  if (typeof from === "string" && Object.hasOwn(FROM_WORDS, event) && FROM_WORDS[event]!.includes(from)) out.from = from;
  return out;
}

/** Strips query strings and ids-looking path segments from a URL path. */
export function sanitizePath(path: string): string {
  const [p = "/"] = path.split(/[?#]/);
  return p
    .split("/")
    // ids, and any long random-looking segment (claim links: 32 url-safe characters)
    .map((seg) => (/^[0-9a-f-]{16,}$/i.test(seg) || /\d{4,}/.test(seg) || /^[A-Za-z0-9_-]{20,}$/.test(seg) ? ":id" : seg))
    .join("/");
}
