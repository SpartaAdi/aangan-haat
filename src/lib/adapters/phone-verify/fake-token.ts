import { indianE164ToDigits, type TokenCheck, type TokenVerifier } from "./token-types";

/**
 * Dev/CI only (local Supabase): the browser's fake sender returns "fake.+91XXXXXXXXXX.<random>" after the
 * code 123456. Selected only against a local Supabase, so no hosted build can accept it.
 */
export const FAKE_TOKEN_PREFIX = "fake.";

export class FakeTokenVerifier implements TokenVerifier {
  readonly name = "fake" as const;
  async verifyToken(idToken: string): Promise<TokenCheck> {
    if (typeof idToken !== "string" || !idToken.startsWith(FAKE_TOKEN_PREFIX)) return { ok: false, reason: "invalid" };
    const phone = indianE164ToDigits(idToken.slice(FAKE_TOKEN_PREFIX.length).split(".")[0]);
    return phone ? { ok: true, phone } : { ok: false, reason: "not_phone" };
  }
}
