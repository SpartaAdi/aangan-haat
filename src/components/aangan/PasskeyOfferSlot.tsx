import { passkeyOfferDue } from "@/lib/auth/passkey-offer";
import { PasskeyOfferLazy as PasskeyOffer } from "./PasskeyLazy";

export async function PasskeyOfferSlot({ userId }: { userId: string | undefined }) {
  return (await passkeyOfferDue(userId)) ? <PasskeyOffer /> : null;
}
