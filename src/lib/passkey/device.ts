import type { ClientPasskeyEvent } from "@/lib/auth/phone-events";

/**
 * Tiny browser checks, safe to bundle on any screen (no WebAuthn code here).
 * true only when this phone/computer has Face ID, Touch ID, fingerprint or a screen lock that can hold a passkey.
 */
export async function platformPasskeyAvailable(): Promise<boolean> {
  try {
    const PKC = typeof window !== "undefined" ? window.PublicKeyCredential : undefined;
    if (!PKC || typeof PKC.isUserVerifyingPlatformAuthenticatorAvailable !== "function") return false;
    return await PKC.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

/** Daily counts only, in the background (never holds up the screen). */
export function reportPasskeyEvent(event: ClientPasskeyEvent): void {
  try {
    if (!navigator.sendBeacon?.("/api/auth/phone-event", event)) void fetch("/api/auth/phone-event", { method: "POST", body: event, keepalive: true }).catch(() => undefined);
  } catch {
    // best effort
  }
}
