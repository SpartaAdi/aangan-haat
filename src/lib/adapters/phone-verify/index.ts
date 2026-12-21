import { isLocalSupabase, supabaseConfig } from "@/lib/supabase/config";
import { FakeTokenVerifier } from "./fake-token";
import { FirebaseTokenVerifier } from "./firebase";
import type { TokenVerifier } from "./token-types";

export type { TokenCheck, TokenVerifier } from "./token-types";
export { TOKEN_MAX_AGE_SECONDS, indianE164ToDigits } from "./token-types";
export { FakeTokenVerifier, FAKE_TOKEN_PREFIX } from "./fake-token";
export { FirebaseTokenVerifier, SECURETOKEN_JWKS_URL } from "./firebase";

/**
 * PhoneVerifyAdapter selection (env PHONE_VERIFY_PROVIDER):
 *   firebase  (default) — the browser sends + checks the code with Firebase; the server checks the
 *                         Firebase ID token. The Send SMS Hook sends nothing.
 *   verifynow — REMOVED in S12b (the S2 rollback path). A leftover setting is read as "firebase", so a
 *                         stale Vercel variable can never break sign-in.
 *   fake      — dev/CI only, and only against a local Supabase (code 123456).
 * Without Firebase settings on a local Supabase, "firebase" falls back to the fake so dev/CI need nothing.
 * A hosted Supabase (preview / production) never gets a fake: it throws instead.
 */
export type PhoneVerifyProvider = "firebase" | "fake";
/** How the screens run: the browser sends the SMS (Firebase or its fake); the server checks a token. */
export type PhoneVerifyMode = { provider: PhoneVerifyProvider; mode: "token" };

export function phoneVerifyMode(env: NodeJS.ProcessEnv = process.env): PhoneVerifyMode {
  const asked = (env.PHONE_VERIFY_PROVIDER ?? "").trim().toLowerCase();
  const local = isLocalSupabase(supabaseConfig(env)?.url);
  if (asked === "fake") {
    if (!local) throw new Error("PHONE_VERIFY_PROVIDER=fake is allowed only with a local Supabase");
    return { provider: "fake", mode: "token" };
  }
  if (asked && asked !== "firebase" && asked !== "verifynow") throw new Error(`Unknown PHONE_VERIFY_PROVIDER "${asked}"`);
  if (env.NEXT_PUBLIC_FIREBASE_PROJECT_ID) return { provider: "firebase", mode: "token" };
  if (local) return { provider: "fake", mode: "token" };
  return { provider: "firebase", mode: "token" }; // not configured: getTokenVerifier throws, screens say "not switched on"
}

/** Browser settings for Firebase (all public by design; protected by authorized domains + reCAPTCHA). */
export type FirebaseWebConfig = { apiKey: string; authDomain: string; projectId: string; appId: string };
export function firebaseWebConfig(env: NodeJS.ProcessEnv = process.env): FirebaseWebConfig | null {
  const apiKey = env.NEXT_PUBLIC_FIREBASE_API_KEY;
  const projectId = env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  const appId = env.NEXT_PUBLIC_FIREBASE_APP_ID;
  const authDomain = env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || (projectId ? `${projectId}.firebaseapp.com` : "");
  if (!apiKey || !projectId || !appId) return null;
  return { apiKey, authDomain, projectId, appId };
}

let cachedVerifier: TokenVerifier | null = null;
export function getTokenVerifier(env: NodeJS.ProcessEnv = process.env): TokenVerifier {
  if (cachedVerifier && env === process.env) return cachedVerifier;
  const { provider } = phoneVerifyMode(env);
  let v: TokenVerifier;
  if (provider === "fake") v = new FakeTokenVerifier();
  else {
    const projectId = env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
    if (!projectId) throw new Error("Firebase is not configured: set NEXT_PUBLIC_FIREBASE_PROJECT_ID");
    v = new FirebaseTokenVerifier(projectId);
  }
  if (env === process.env) cachedVerifier = v;
  return v;
}
