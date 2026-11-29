import { passkeysAllowedFor } from "@/lib/auth/passkey";
import { hasPasskeyHint } from "@/lib/auth/passkey-server";
import { PasskeyOfferLazy as PasskeyOffer } from "./PasskeyLazy";

/** Server gate for the Face ID / fingerprint offer: flag + allowlist, and not on a browser that already has one. */
export async function PasskeyOfferSlot({ userId }: { userId: string | undefined }) {
  if (!passkeysAllowedFor(userId) || (await hasPasskeyHint())) return null;
  return <PasskeyOffer />;
}
