import type { PhoneSender } from "./types";

/**
 * Dev/CI stand-in for Firebase (only when the server runs against a local Supabase).
 * Code 123456 works; the number 90000 00000 simulates Firebase refusing to send (fallback test).
 */
export const FAKE_CODE = "123456";
export const FAKE_BLOCKED_NUMBER = "919000000000";

export function createFakeSender(): PhoneSender {
  let sentTo: string | null = null;
  return {
    async send(phone) {
      if (phone === FAKE_BLOCKED_NUMBER) return { ok: false, reason: "send_failed", event: "send_blocked", detail: "captcha-check-failed" };
      sentTo = phone;
      return { ok: true };
    },
    async confirm(code) {
      if (!sentTo) return { ok: false, reason: "expired", event: "code_expired" };
      if (code !== FAKE_CODE) return { ok: false, reason: "wrong_code", event: "code_wrong" };
      // Unique per sign-in, like a real Firebase token (each token is single use).
      return { ok: true, idToken: `fake.+${sentTo}.${crypto.randomUUID()}` };
    },
    async discard() {
      sentTo = null;
    },
  };
}
