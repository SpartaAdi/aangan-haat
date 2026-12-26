import "server-only";
import { cookies } from "next/headers";
import { GOOGLE_HINT_COOKIE } from "./flow";

/**
 * R3a · "the last sign-in on this phone was with Google": the mobile number comes first for everybody else, but someone
 * who used Google here still finds it on top. One fixed value, no person in it; any other way of signing in removes it.
 * Set in /auth/callback. Named in Privacy › "On your phone".
 */
export async function clearGoogleHint(): Promise<void> {
  const store = await cookies();
  if (store.get(GOOGLE_HINT_COOKIE)) store.delete(GOOGLE_HINT_COOKIE);
}

export async function hasGoogleHint(): Promise<boolean> {
  return (await cookies()).get(GOOGLE_HINT_COOKIE)?.value === "1";
}
