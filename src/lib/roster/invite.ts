/** Parent invite links (S5). The token is 24 random bytes from Postgres in base64url = 32 characters. */
export const isInviteToken = (t: string) => /^[A-Za-z0-9_-]{32}$/.test(t);

export type InviteOutcome = "linked" | "mismatch" | "no_phone" | "busy" | "used" | "expired" | "revoked" | "locked" | "invalid" | "paused" | "consent" | "failed";

/** ROSTER_INVITES=off pauses invite links (kill switch). Default on. */
export const invitesOn = (env: NodeJS.ProcessEnv = process.env) => env.ROSTER_INVITES !== "off";

/** Preview-only test tools: VERCEL_ENV must be 'preview' AND ROSTER_TEST_TOOLS=on (Aditya, 3 Dec). */
export const testToolsOn = (env: NodeJS.ProcessEnv = process.env) => env.VERCEL_ENV === "preview" && env.ROSTER_TEST_TOOLS === "on";
