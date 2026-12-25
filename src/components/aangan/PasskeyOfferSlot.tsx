import { passkeysAllowedFor } from "@/lib/auth/passkey";
import { hasPasskeyHint } from "@/lib/auth/passkey-server";
import { PasskeyOfferLazy as PasskeyOffer } from "./PasskeyLazy";

/** The Face ID / fingerprint offer may be made here: flag + allowlist, and not on a browser that already has one. */
export async function passkeyOfferDue(userId: string | undefined): Promise<boolean> {
  return passkeysAllowedFor(userId) && !(await hasPasskeyHint());
}

export async function PasskeyOfferSlot({ userId }: { userId: string | undefined }) {
  return (await passkeyOfferDue(userId)) ? <PasskeyOffer /> : null;
}
