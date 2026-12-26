import "server-only";
import { passkeysAllowedFor } from "./passkey";
import { hasPasskeyHint } from "./passkey-server";

/** The Face ID / fingerprint offer may be made here: flag + allowlist, and not on a browser that already has one. */
export async function passkeyOfferDue(userId: string | undefined): Promise<boolean> {
  return passkeysAllowedFor(userId) && !(await hasPasskeyHint());
}
