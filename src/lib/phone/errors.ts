import type { AuthFailure } from "@/lib/adapters/auth/types";
import type { ClientPhoneEvent } from "@/lib/auth/phone-events";

/**
 * Firebase Auth error codes → what the screen says + what we count. Pure, unit-tested.
 * Every SEND failure except a mistyped number is "send_failed", which shows the fallback
 * ("Couldn't send the code. Sign in with Google or email instead.").
 */
export function mapSendError(code: unknown): { reason: AuthFailure; event: ClientPhoneEvent } {
  switch (code) {
    case "auth/invalid-phone-number":
    case "auth/missing-phone-number":
      return { reason: "invalid_input", event: "send_other" };
    case "auth/captcha-check-failed":
    case "auth/invalid-app-credential":
    case "auth/missing-app-credential":
    case "auth/recaptcha-not-enabled":
    case "auth/invalid-recaptcha-token":
    case "auth/missing-recaptcha-token":
    case "auth/invalid-recaptcha-action":
    case "auth/recaptcha-check-failed":
    case "auth/operation-not-allowed":
    case "auth/admin-restricted-operation":
    case "auth/unauthorized-domain":
      return { reason: "send_failed", event: "send_blocked" };
    case "auth/quota-exceeded":
      return { reason: "send_failed", event: "send_quota" };
    case "auth/too-many-requests":
      return { reason: "send_failed", event: "send_too_many" };
    case "auth/network-request-failed":
    case "auth/timeout":
      return { reason: "send_failed", event: "send_network" };
    default:
      return { reason: "send_failed", event: "send_other" };
  }
}

export function mapConfirmError(code: unknown): { reason: AuthFailure; event: ClientPhoneEvent | null } {
  switch (code) {
    case "auth/invalid-verification-code":
    case "auth/missing-verification-code":
      return { reason: "wrong_code", event: "code_wrong" };
    case "auth/code-expired":
    case "auth/session-expired":
    case "auth/invalid-verification-id":
      return { reason: "expired", event: "code_expired" };
    case "auth/too-many-requests":
      return { reason: "rate_limited", event: "send_too_many" };
    case "auth/network-request-failed":
      return { reason: "unknown", event: "send_network" };
    default:
      return { reason: "unknown", event: null };
  }
}

export const firebaseCode = (e: unknown): unknown => (e && typeof e === "object" ? (e as { code?: unknown }).code : undefined);

/**
 * Short code shown under the fallback ("Error code for support: …") so a failed send on someone's
 * phone can be diagnosed. Firebase's own code, plus the server's UPPER_CASE reason when Firebase only
 * says something generic. Never any digit run (no phone numbers), ≤ 60 characters.
 */
export function supportCode(e: unknown): string {
  const raw = e && typeof e === "object" ? (e as { code?: unknown; message?: unknown }) : {};
  const code = typeof raw.code === "string" && /^auth\/[a-z0-9-]{1,50}$/.test(raw.code) ? raw.code.slice(5) : null;
  if (!code) return "unknown";
  const msg = typeof raw.message === "string" ? raw.message : "";
  const reason = msg.match(/\b[A-Z][A-Z_]{5,40}\b/)?.[0];
  return (reason ? `${code} · ${reason}` : code).replace(/\d{4,}/g, "").slice(0, 60);
}
