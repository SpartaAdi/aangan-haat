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

/**
 * S9c V-7: which saved passkeys live on THIS phone. The server can't tell (the list only has device types), so the phone
 * remembers the ids it added. "Add this device" hides while one of them is still in the account's list, and shows again
 * once it is removed. Ids only: no names, no device details.
 */
const HERE_KEY = "aangan.passkeyHere.v1";
export function passkeysHere(): string[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(HERE_KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").slice(-20) : [];
  } catch {
    return [];
  }
}
export function rememberPasskeysHere(ids: string[]): void {
  try {
    localStorage.setItem(HERE_KEY, JSON.stringify([...new Set([...passkeysHere(), ...ids])].slice(-20)));
  } catch {
    // private mode: the button simply stays
  }
}
