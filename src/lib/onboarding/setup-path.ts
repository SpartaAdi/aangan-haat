import type { BusinessType } from "./catalog";

/** Set-up after sign-in, and the way there. On its own: every sign-in screen reads it, and must not carry the rest. */
export const SETUP_PATH = "/onboarding/setup";
/** Where someone signs in from set-up, and which kind of page waits for them. */
export const signInRoad = (type: BusinessType | null) => `${SETUP_PATH}${type ? `?k=${type}` : ""}`;
/** The kind behind `next` when a sign-in is step 6 of set-up; null when it is any other sign-in. */
export function setupSignIn(next: string | undefined): { type: BusinessType | null } | null {
  const m = /^\/onboarding\/setup(?:\?k=(class|food|service|made|event))?$/.exec(next ?? "");
  return m ? { type: (m[1] as BusinessType | undefined) ?? null } : null;
}
