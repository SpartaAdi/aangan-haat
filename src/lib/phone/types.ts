import type { AuthFailure } from "@/lib/adapters/auth/types";
import type { ClientPhoneEvent } from "@/lib/auth/phone-events";

/** Browser half of phone sign-in: send the SMS and check the code with the provider (Firebase). */
/** detail = short support code (Firebase's error), shown in small print under the fallback. */
export type SendOutcome = { ok: true } | { ok: false; reason: AuthFailure; event: ClientPhoneEvent | null; detail?: string };
export type ConfirmOutcome = { ok: true; idToken: string } | { ok: false; reason: AuthFailure; event: ClientPhoneEvent | null };

export interface PhoneSender {
  /** phone = 12 digits, 91XXXXXXXXXX */
  send(phone: string): Promise<SendOutcome>;
  confirm(code: string): Promise<ConfirmOutcome>;
  /** After our server has opened the session: forget the Firebase user (no numbers kept at Firebase). */
  discard(): Promise<void>;
}

export type SenderOptions = {
  provider: "firebase" | "fake";
  locale: "en" | "hi";
  /** Previews only, with ?e2e=1: Firebase fictional test numbers without reCAPTCHA. Never on production. */
  testMode: boolean;
};
