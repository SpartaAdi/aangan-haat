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
