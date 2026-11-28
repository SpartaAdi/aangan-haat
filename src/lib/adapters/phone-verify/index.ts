import { isLocalSupabase, supabaseConfig } from "@/lib/supabase/config";
import { FakeSmsAdapter } from "./fake";
import { FakeTokenVerifier } from "./fake-token";
import { FirebaseTokenVerifier } from "./firebase";
import type { TokenVerifier } from "./token-types";
import type { SmsAdapter } from "./types";
import { VerifyNowSmsAdapter } from "./verifynow";

export type { SmsAdapter, SmsSendResult, SmsVerifyResult } from "./types";
export type { TokenCheck, TokenVerifier } from "./token-types";
export { TOKEN_MAX_AGE_SECONDS, indianE164ToDigits } from "./token-types";
export { FakeSmsAdapter, FAKE_SMS_CODE } from "./fake";
export { FakeTokenVerifier, FAKE_TOKEN_PREFIX } from "./fake-token";
export { FirebaseTokenVerifier, SECURETOKEN_JWKS_URL } from "./firebase";
export { VerifyNowSmsAdapter } from "./verifynow";

/**
 * PhoneVerifyAdapter selection (env PHONE_VERIFY_PROVIDER):
 *   firebase  (default) — the browser sends + checks the code with Firebase; the server checks the
 *                         Firebase ID token. The Send SMS Hook sends nothing.
 *   verifynow (rollback, one release; delete in S12) — the S2 path: the hook asks VerifyNow to text
 *                         its own code, the server checks the typed code with VerifyNow.
 *   fake      — dev/CI only, and only against a local Supabase (code 123456).
 * Without Firebase settings on a local Supabase, "firebase" falls back to the fake so dev/CI need nothing.
 * A hosted Supabase (preview / production) never gets a fake: it throws instead.
 */
export type PhoneVerifyProvider = "firebase" | "verifynow" | "fake";
/** How the screens run: "token" = browser sends the SMS (Firebase or its fake); "server" = VerifyNow. */
export type PhoneVerifyMode = { provider: PhoneVerifyProvider; mode: "token" | "server" };

export function phoneVerifyMode(env: NodeJS.ProcessEnv = process.env): PhoneVerifyMode {
  const asked = (env.PHONE_VERIFY_PROVIDER ?? "").trim().toLowerCase();
  const local = isLocalSupabase(supabaseConfig(env)?.url);
  if (asked === "verifynow") return { provider: "verifynow", mode: "server" };
  if (asked === "fake") {
    if (!local) throw new Error("PHONE_VERIFY_PROVIDER=fake is allowed only with a local Supabase");
    return { provider: "fake", mode: "token" };
  }
  if (asked && asked !== "firebase") throw new Error(`Unknown PHONE_VERIFY_PROVIDER "${asked}"`);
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
  const { provider, mode } = phoneVerifyMode(env);
  if (mode !== "token") throw new Error("Token verification is off (PHONE_VERIFY_PROVIDER=verifynow)");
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

let cached: SmsAdapter | null = null;

/**
 * VerifyNow when its keys are set. The fake (code 123456) is allowed ONLY against a local Supabase,
 * so a preview or production build can never accept a fake code for a real number.
 */
export function getSmsAdapter(env: NodeJS.ProcessEnv = process.env): SmsAdapter {
  if (cached && env === process.env) return cached;
  const customerId = env.MESSAGE_CENTRAL_CUSTOMER_ID;
  // Message Central's token call wants the account password Base64-encoded. We store the plain
  // password as a Vercel secret and encode it here, so nobody pastes a password into an online tool.
  const key = env.MESSAGE_CENTRAL_KEY || (env.MESSAGE_CENTRAL_PASSWORD ? Buffer.from(env.MESSAGE_CENTRAL_PASSWORD, "utf8").toString("base64") : undefined);
  let adapter: SmsAdapter;
  if (customerId && key) adapter = new VerifyNowSmsAdapter(customerId, key);
  else if (isLocalSupabase(supabaseConfig(env)?.url)) adapter = new FakeSmsAdapter();
  else throw new Error("SMS is not configured: set MESSAGE_CENTRAL_CUSTOMER_ID and MESSAGE_CENTRAL_PASSWORD");
  if (env === process.env) cached = adapter;
  return adapter;
}
