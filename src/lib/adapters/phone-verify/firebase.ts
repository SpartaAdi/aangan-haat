import { createRemoteJWKSet, errors, jwtVerify, type JWTVerifyGetKey } from "jose";
import { indianE164ToDigits, TOKEN_MAX_AGE_SECONDS, type TokenCheck, type TokenVerifier } from "./token-types";

/**
 * Checks a Firebase Auth ID token the way Firebase documents for third-party JWT libraries
 * (firebase.google.com/docs/auth/admin/verify-id-tokens), with Google's PUBLIC keys only —
 * no service account, no private key:
 *   alg RS256 · kid one of Google's securetoken keys · aud = project id ·
 *   iss = https://securetoken.google.com/<project id> · exp future · iat past · sub non-empty ·
 *   auth_time past.
 * Plus our own rules: signed in with a phone (firebase.sign_in_provider = "phone"), an Indian
 * mobile number, and the sign-in happened in the last 10 minutes.
 * The JWK endpoint below serves the same keys as Google's x509 endpoint; jose caches them.
 */
export const SECURETOKEN_JWKS_URL = "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com";
const SKEW_SECONDS = 30;

let sharedKeys: JWTVerifyGetKey | null = null;
function googleKeys(): JWTVerifyGetKey {
  sharedKeys ??= createRemoteJWKSet(new URL(SECURETOKEN_JWKS_URL), { cacheMaxAge: 60 * 60 * 1000, timeoutDuration: 4000 });
  return sharedKeys;
}

export class FirebaseTokenVerifier implements TokenVerifier {
  readonly name = "firebase" as const;

  constructor(
    private readonly projectId: string,
    private readonly keys: JWTVerifyGetKey = googleKeys(),
    private readonly now: () => number = Date.now,
  ) {
    if (!/^[a-z0-9-]{4,40}$/.test(projectId)) throw new Error("Firebase project id looks wrong");
  }

  /**
   * On a cold server, start downloading Google's keys so verifyToken doesn't wait for them later.
   * jose shares one download between this and verifyToken; a failure here is ignored (verifyToken
   * fetches again and decides). Checks nothing, accepts nothing.
   */
  warm(): void {
    const k = this.keys as JWTVerifyGetKey & Partial<{ fresh: boolean; reloading: boolean; reload: () => Promise<void> }>;
    if (typeof k.reload !== "function" || k.fresh || k.reloading) return;
    k.reload().catch(() => undefined);
  }

  async verifyToken(idToken: string): Promise<TokenCheck> {
    if (typeof idToken !== "string" || idToken.length > 4096) return { ok: false, reason: "invalid" };
    const nowS = Math.floor(this.now() / 1000);
    try {
      const { payload, protectedHeader } = await jwtVerify(idToken, this.keys, {
        algorithms: ["RS256"],
        audience: this.projectId,
        issuer: `https://securetoken.google.com/${this.projectId}`,
        currentDate: new Date(this.now()),
        clockTolerance: SKEW_SECONDS,
        requiredClaims: ["exp", "iat", "sub", "auth_time"],
      });
      if (typeof protectedHeader.kid !== "string" || !protectedHeader.kid) return { ok: false, reason: "invalid" };
      if (typeof payload.sub !== "string" || !payload.sub || payload.sub.length > 128) return { ok: false, reason: "invalid" };
      const authTime = Number(payload.auth_time);
      const iat = Number(payload.iat);
      if (!Number.isFinite(authTime) || authTime > nowS + SKEW_SECONDS) return { ok: false, reason: "invalid" };
      if (!Number.isFinite(iat) || iat > nowS + SKEW_SECONDS) return { ok: false, reason: "invalid" };
      if (nowS - authTime > TOKEN_MAX_AGE_SECONDS) return { ok: false, reason: "stale" };
      const firebase = payload.firebase as { sign_in_provider?: unknown } | undefined;
      if (firebase?.sign_in_provider !== "phone") return { ok: false, reason: "not_phone" };
      const phone = indianE164ToDigits(payload.phone_number);
      if (!phone) return { ok: false, reason: "not_phone" };
      return { ok: true, phone };
    } catch (e) {
      if (e instanceof errors.JWTExpired) return { ok: false, reason: "expired" };
      return { ok: false, reason: "invalid" };
    }
  }
}
