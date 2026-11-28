/**
 * Firebase phone sign-in, server half (pure: every outside call is injected, so it is unit-tested).
 * The browser has already sent the SMS and checked the code with Firebase; it hands us the Firebase
 * ID token plus the number the person typed. Only if ALL of these hold do we open a Supabase session:
 *   1. this IP is under its hourly limit
 *   2. the token is genuine, unexpired, from a phone sign-in in the last 10 minutes (TokenVerifier)
 *   3. the token's number is exactly the number typed on screen
 *   4. this number is under its hourly limit
 *   5. this token has never been used before (single use)
 * Then `bridge` completes Supabase's own phone sign-in for that number (see SupabaseAuthAdapter).
 */
import type { AuthFailure, AuthOutcome } from "@/lib/adapters/auth/types";
import type { TokenVerifier } from "@/lib/adapters/phone-verify/token-types";
import { normalizeIndianMobile } from "@/lib/rules/links";
import type { ServerPhoneEvent } from "./phone-events";

export type PhoneKind = "sms" | "phone_change";

export const LIMITS = {
  /**
   * Finished sign-ins per IP per hour. Generous: mobile networks put many phones behind one IP, and
   * each try already needs a valid Firebase token (an SMS Firebase agreed to send).
   */
  ip: { bucket: "signin_ip", limit: 60, windowSeconds: 3600 },
  /** Finished sign-ins per number per hour. */
  number: { bucket: "signin_number", limit: 6, windowSeconds: 3600 },
} as const;

export type PhoneTokenDeps = {
  verifier: Pick<TokenVerifier, "verifyToken">;
  allow: (bucket: string, key: string, limit: number, windowSeconds: number) => Promise<boolean>;
  claimToken: (idToken: string) => Promise<boolean>;
  count: (event: ServerPhoneEvent) => Promise<void>;
  bridge: (phone: string, kind: PhoneKind) => Promise<AuthOutcome>;
  /** Limits multiplier: 1 everywhere except a LOCAL Supabase (the e2e suite signs in hundreds of times). */
  limitScale?: number;
};

export type PhoneTokenInput = { idToken: string; typedPhone: string; kind: PhoneKind; ip: string };

const fail = (reason: AuthFailure): AuthOutcome => ({ ok: false, reason });

export async function completeWithToken(input: PhoneTokenInput, deps: PhoneTokenDeps): Promise<AuthOutcome> {
  const typed = normalizeIndianMobile(String(input.typedPhone ?? ""));
  if (!typed || typeof input.idToken !== "string" || !input.idToken) return fail("invalid_input");

  if (!(await deps.allow(LIMITS.ip.bucket, `ip:${input.ip}`, LIMITS.ip.limit * (deps.limitScale ?? 1), LIMITS.ip.windowSeconds))) {
    await deps.count("throttled_ip");
    return fail("rate_limited");
  }

  const check = await deps.verifier.verifyToken(input.idToken);
  if (!check.ok) {
    await deps.count(check.reason === "stale" || check.reason === "expired" ? "token_stale" : "token_rejected");
    return fail(check.reason === "stale" || check.reason === "expired" ? "expired" : "unknown");
  }
  if (check.phone !== typed) {
    await deps.count("phone_mismatch");
    return fail("unknown");
  }

  if (!(await deps.allow(LIMITS.number.bucket, `phone:${check.phone}`, LIMITS.number.limit * (deps.limitScale ?? 1), LIMITS.number.windowSeconds))) {
    await deps.count("throttled_number");
    return fail("rate_limited");
  }

  if (!(await deps.claimToken(input.idToken))) {
    await deps.count("token_reused");
    return fail("expired");
  }

  const res = await deps.bridge(check.phone, input.kind);
  await deps.count(res.ok ? "token_ok" : "bridge_failed");
  return res;
}
