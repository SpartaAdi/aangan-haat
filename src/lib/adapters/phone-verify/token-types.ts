/**
 * Token-based phone verification (Firebase): the BROWSER sends the SMS and checks the code with the
 * provider; our server only receives a signed ID token and checks it. No secret is involved —
 * the provider's public keys prove the token is genuine.
 */
export type TokenCheck =
  | { ok: true; phone: string /** 12 digits, 91XXXXXXXXXX */ }
  | { ok: false; reason: "invalid" | "expired" | "stale" | "not_phone" };

export interface TokenVerifier {
  readonly name: "firebase" | "fake";
  verifyToken(idToken: string): Promise<TokenCheck>;
  /** Optional: start fetching public keys now (never throws, checks nothing). */
  warm?(): void;
}

/** The token must come from a sign-in finished within this window (also the Supabase code's life). */
export const TOKEN_MAX_AGE_SECONDS = 10 * 60;

/** "+919876543210" → "919876543210"; anything that isn't an Indian mobile → null. */
export function indianE164ToDigits(v: unknown): string | null {
  return typeof v === "string" && /^\+91[6-9]\d{9}$/.test(v) ? v.slice(1) : null;
}
