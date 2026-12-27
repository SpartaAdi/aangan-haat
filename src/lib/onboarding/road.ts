import "server-only";
import type { Account } from "@/lib/auth/account";
import { loadFlatView } from "@/lib/verification/load";

/** Does set-up still ask this person for their flat? Not when it is confirmed, and not while a paper is being checked. */
export async function flatAsked(account: Account): Promise<boolean> {
  const v = await loadFlatView(account).catch(() => null);
  return !v || (v.state !== "confirmed" && v.state !== "review");
}
