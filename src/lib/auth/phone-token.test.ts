import { createHmac } from "node:crypto";
import { exportJWK, generateKeyPair, createLocalJWKSet, SignJWT, type JWTPayload, type CryptoKey } from "jose";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { FakeTokenVerifier, FirebaseTokenVerifier, phoneVerifyMode, getTokenVerifier, firebaseWebConfig } from "@/lib/adapters/phone-verify";
import { mapConfirmError, mapSendError } from "@/lib/phone/errors";
import { CLIENT_PHONE_EVENTS, SERVER_PHONE_EVENTS, isClientPhoneEvent } from "./phone-events";
import { completeWithToken, LIMITS, type PhoneTokenDeps } from "./phone-token";

const PROJECT = "aangan-haat";
const NOW = Date.UTC(2026, 10, 28, 6, 0, 0);
const nowS = Math.floor(NOW / 1000);

let googleKey: CryptoKey;
let otherKey: CryptoKey;
let jwks: ReturnType<typeof createLocalJWKSet>;

beforeAll(async () => {
  const g = await generateKeyPair("RS256", { extractable: true });
  const o = await generateKeyPair("RS256", { extractable: true });
  googleKey = g.privateKey;
  otherKey = o.privateKey;
  jwks = createLocalJWKSet({ keys: [{ ...(await exportJWK(g.publicKey)), kid: "k1", alg: "RS256", use: "sig" }] });
});

const good = (): JWTPayload => ({
  iss: `https://securetoken.google.com/${PROJECT}`,
  aud: PROJECT,
  sub: "firebase-uid-1",
  iat: nowS - 5,
  exp: nowS + 3600,
  auth_time: nowS - 5,
  phone_number: "+919876543210",
  firebase: { sign_in_provider: "phone", identities: { phone: ["+919876543210"] } },
});

async function sign(payload: JWTPayload, key: CryptoKey = googleKey, kid = "k1") {
  return new SignJWT(payload).setProtectedHeader({ alg: "RS256", kid, typ: "JWT" }).sign(key);
}
const verifier = () => new FirebaseTokenVerifier(PROJECT, jwks, () => NOW);

describe("Firebase ID token check (Google public keys only)", () => {
  it("accepts a genuine phone token and returns the 12-digit number", async () => {
    expect(await verifier().verifyToken(await sign(good()))).toEqual({ ok: true, phone: "919876543210" });
  });
  it("rejects the wrong audience (another Firebase project)", async () => {
    expect(await verifier().verifyToken(await sign({ ...good(), aud: "someone-else" }))).toEqual({ ok: false, reason: "invalid" });
  });
  it("rejects the wrong issuer", async () => {
    expect(await verifier().verifyToken(await sign({ ...good(), iss: "https://securetoken.google.com/someone-else" }))).toEqual({ ok: false, reason: "invalid" });
    expect(await verifier().verifyToken(await sign({ ...good(), iss: "https://evil.example" }))).toEqual({ ok: false, reason: "invalid" });
  });
  it("rejects an expired token", async () => {
    expect(await verifier().verifyToken(await sign({ ...good(), exp: nowS - 120 }))).toEqual({ ok: false, reason: "expired" });
  });
  it("rejects a sign-in older than 10 minutes (auth_time), even if the token is still valid", async () => {
    expect(await verifier().verifyToken(await sign({ ...good(), auth_time: nowS - 11 * 60 }))).toEqual({ ok: false, reason: "stale" });
  });
  it("rejects auth_time or iat in the future, and a missing auth_time", async () => {
    expect((await verifier().verifyToken(await sign({ ...good(), auth_time: nowS + 600 }))).ok).toBe(false);
    expect((await verifier().verifyToken(await sign({ ...good(), iat: nowS + 600 }))).ok).toBe(false);
    const { auth_time: _a, ...noAuthTime } = good();
    expect((await verifier().verifyToken(await sign(noAuthTime))).ok).toBe(false);
  });
  it("rejects a tampered token (number swapped after signing)", async () => {
    const [h, , s] = (await sign(good())).split(".");
    const forged = Buffer.from(JSON.stringify({ ...good(), phone_number: "+919999999999" })).toString("base64url");
    expect(await verifier().verifyToken(`${h}.${forged}.${s}`)).toEqual({ ok: false, reason: "invalid" });
  });
  it("rejects a token signed by any other key, an unknown kid, alg none and HS256", async () => {
    expect((await verifier().verifyToken(await sign(good(), otherKey))).ok).toBe(false);
    expect((await verifier().verifyToken(await sign(good(), googleKey, "k-unknown"))).ok).toBe(false);
    const none = `${Buffer.from(JSON.stringify({ alg: "none", kid: "k1" })).toString("base64url")}.${Buffer.from(JSON.stringify(good())).toString("base64url")}.`;
    expect((await verifier().verifyToken(none)).ok).toBe(false);
    const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");
    const body = `${b64({ alg: "HS256", kid: "k1" })}.${b64(good())}`;
    const hs = `${body}.${createHmac("sha256", "x".repeat(32)).update(body).digest("base64url")}`;
    expect((await verifier().verifyToken(hs)).ok).toBe(false);
  });
  it("rejects a non-phone sign-in, a missing number, and a non-Indian number", async () => {
    expect(await verifier().verifyToken(await sign({ ...good(), firebase: { sign_in_provider: "google.com" } }))).toEqual({ ok: false, reason: "not_phone" });
    const { phone_number: _p, ...noPhone } = good();
    expect(await verifier().verifyToken(await sign(noPhone))).toEqual({ ok: false, reason: "not_phone" });
    expect(await verifier().verifyToken(await sign({ ...good(), phone_number: "+14155550100" }))).toEqual({ ok: false, reason: "not_phone" });
  });
  it("rejects an empty sub, garbage and oversized input", async () => {
    expect((await verifier().verifyToken(await sign({ ...good(), sub: "" }))).ok).toBe(false);
    expect((await verifier().verifyToken("not.a.jwt")).ok).toBe(false);
    expect((await verifier().verifyToken("x".repeat(5000))).ok).toBe(false);
  });
});

function deps(over: Partial<PhoneTokenDeps> = {}) {
  const events: string[] = [];
  const bridge = vi.fn(async () => ({ ok: true as const }));
  const d: PhoneTokenDeps = {
    verifier: { verifyToken: async () => ({ ok: true, phone: "919876543210" }) },
    allow: async () => true,
    claimToken: async () => true,
    count: async (e) => void events.push(e),
    bridge,
    ...over,
  };
  return { d, events, bridge: (over.bridge as typeof bridge | undefined) ?? bridge };
}
const input = { idToken: "t", typedPhone: "98765 43210", kind: "sms" as const, ip: "1.2.3.4" };

describe("server half: token → Supabase session", () => {
  it("opens the session for the exact number, once", async () => {
    const { d, events, bridge } = deps();
    expect(await completeWithToken(input, d)).toEqual({ ok: true });
    expect(bridge).toHaveBeenCalledWith("919876543210", "sms");
    expect(events).toEqual(["token_ok"]);
  });
  it("phone mismatch → rejected, Supabase never asked", async () => {
    const { d, events, bridge } = deps();
    expect(await completeWithToken({ ...input, typedPhone: "9876543211" }, d)).toEqual({ ok: false, reason: "unknown" });
    expect(bridge).not.toHaveBeenCalled();
    expect(events).toEqual(["phone_mismatch"]);
  });
  it("a rejected token (wrong aud / tampered) → rejected, Supabase never asked", async () => {
    const { d, events, bridge } = deps({ verifier: { verifyToken: async () => ({ ok: false, reason: "invalid" }) } });
    expect(await completeWithToken(input, d)).toEqual({ ok: false, reason: "unknown" });
    expect(bridge).not.toHaveBeenCalled();
    expect(events).toEqual(["token_rejected"]);
  });
  it("an expired / stale token → 'send a new code'", async () => {
    const { d, events } = deps({ verifier: { verifyToken: async () => ({ ok: false, reason: "stale" }) } });
    expect(await completeWithToken(input, d)).toEqual({ ok: false, reason: "expired" });
    expect(events).toEqual(["token_stale"]);
  });
  it("a token used twice → second use refused", async () => {
    const used = new Set<string>();
    const { d, events, bridge } = deps({ claimToken: async (t) => (used.has(t) ? false : (used.add(t), true)) });
    expect((await completeWithToken(input, d)).ok).toBe(true);
    expect(await completeWithToken(input, d)).toEqual({ ok: false, reason: "expired" });
    expect(bridge).toHaveBeenCalledTimes(1);
    expect(events).toEqual(["token_ok", "token_reused"]);
  });
  it("per-IP throttle stops before the token is even checked", async () => {
    const verifyToken = vi.fn();
    const { d, events } = deps({ allow: async (b) => b !== LIMITS.ip.bucket, verifier: { verifyToken } });
    expect(await completeWithToken(input, d)).toEqual({ ok: false, reason: "rate_limited" });
    expect(verifyToken).not.toHaveBeenCalled();
    expect(events).toEqual(["throttled_ip"]);
  });
  it("per-number throttle", async () => {
    const { d, events, bridge } = deps({ allow: async (b) => b !== LIMITS.number.bucket });
    expect(await completeWithToken(input, d)).toEqual({ ok: false, reason: "rate_limited" });
    expect(bridge).not.toHaveBeenCalled();
    expect(events).toEqual(["throttled_number"]);
  });
  it("throttle keys never carry anything but the kind prefix + value (hashed by the guard)", async () => {
    const keys: string[] = [];
    const { d } = deps({ allow: async (_b, k) => (keys.push(k), true) });
    await completeWithToken(input, d);
    expect(keys).toEqual(["ip:1.2.3.4", "phone:919876543210"]);
  });
  it("bad input never reaches anything", async () => {
    const allow = vi.fn(async () => true);
    const { d } = deps({ allow });
    expect(await completeWithToken({ ...input, typedPhone: "12345" }, d)).toEqual({ ok: false, reason: "invalid_input" });
    expect(await completeWithToken({ ...input, idToken: "" }, d)).toEqual({ ok: false, reason: "invalid_input" });
    expect(allow).not.toHaveBeenCalled();
  });
  it("a Supabase failure is reported and counted", async () => {
    const { d, events } = deps({ bridge: async () => ({ ok: false, reason: "send_failed" }) });
    expect(await completeWithToken(input, d)).toEqual({ ok: false, reason: "send_failed" });
    expect(events).toEqual(["bridge_failed"]);
  });
});

describe("which phone provider runs", () => {
  const hosted = { SUPABASE_URL: "https://abc.supabase.co", SUPABASE_PUBLISHABLE_KEY: "k" } as unknown as NodeJS.ProcessEnv;
  const local = { SUPABASE_URL: "http://127.0.0.1:54321", SUPABASE_PUBLISHABLE_KEY: "k" } as unknown as NodeJS.ProcessEnv;
  it("Firebase by default", () => {
    expect(phoneVerifyMode({ ...hosted, NEXT_PUBLIC_FIREBASE_PROJECT_ID: PROJECT })).toEqual({ provider: "firebase", mode: "token" });
    expect(getTokenVerifier({ ...hosted, NEXT_PUBLIC_FIREBASE_PROJECT_ID: PROJECT }).name).toBe("firebase");
  });
  it("a leftover PHONE_VERIFY_PROVIDER=verifynow (removed in S12b) is read as Firebase, never breaks sign-in", () => {
    expect(phoneVerifyMode({ ...hosted, NEXT_PUBLIC_FIREBASE_PROJECT_ID: PROJECT, PHONE_VERIFY_PROVIDER: "verifynow" })).toEqual({ provider: "firebase", mode: "token" });
    expect(getTokenVerifier({ ...hosted, NEXT_PUBLIC_FIREBASE_PROJECT_ID: PROJECT, PHONE_VERIFY_PROVIDER: "verifynow" }).name).toBe("firebase");
  });
  it("the fake only against a local Supabase", () => {
    expect(phoneVerifyMode(local)).toEqual({ provider: "fake", mode: "token" });
    expect(() => phoneVerifyMode({ ...hosted, PHONE_VERIFY_PROVIDER: "fake" })).toThrow();
  });
  it("a hosted build without Firebase settings refuses (never the fake)", () => {
    expect(() => getTokenVerifier(hosted)).toThrow(/not configured/);
  });
  it("an unknown provider name is an error, not a silent default", () => {
    expect(() => phoneVerifyMode({ ...hosted, PHONE_VERIFY_PROVIDER: "twilio" })).toThrow();
  });
  it("web config needs api key, project id and app id; auth domain defaults to the project's", () => {
    expect(firebaseWebConfig({ NEXT_PUBLIC_FIREBASE_API_KEY: "a", NEXT_PUBLIC_FIREBASE_PROJECT_ID: PROJECT, NEXT_PUBLIC_FIREBASE_APP_ID: "x" } as unknown as NodeJS.ProcessEnv)).toEqual({
      apiKey: "a",
      projectId: PROJECT,
      appId: "x",
      authDomain: "aangan-haat.firebaseapp.com",
    });
    expect(firebaseWebConfig({ NEXT_PUBLIC_FIREBASE_PROJECT_ID: PROJECT } as unknown as NodeJS.ProcessEnv)).toBeNull();
  });
  it("the fake token is accepted only in its own shape", async () => {
    const f = new FakeTokenVerifier();
    expect(await f.verifyToken("fake.+919876543210.abc")).toEqual({ ok: true, phone: "919876543210" });
    expect((await f.verifyToken("eyJhbGciOi.x.y")).ok).toBe(false);
  });
});

describe("Firebase errors → screen + counts", () => {
  it("every refusal to send shows the Google / email fallback", () => {
    for (const code of ["auth/captcha-check-failed", "auth/invalid-app-credential", "auth/quota-exceeded", "auth/too-many-requests", "auth/network-request-failed", "auth/whatever"]) {
      expect(mapSendError(code).reason).toBe("send_failed");
    }
    expect(mapSendError("auth/captcha-check-failed").event).toBe("send_blocked");
    expect(mapSendError("auth/quota-exceeded").event).toBe("send_quota");
    expect(mapSendError("auth/invalid-phone-number").reason).toBe("invalid_input");
  });
  it("code errors", () => {
    expect(mapConfirmError("auth/invalid-verification-code").reason).toBe("wrong_code");
    expect(mapConfirmError("auth/code-expired").reason).toBe("expired");
  });
  it("events are a closed list of plain names (counts only, nothing personal)", () => {
    for (const e of [...SERVER_PHONE_EVENTS, ...CLIENT_PHONE_EVENTS]) expect(e).toMatch(/^[a-z_]{1,32}$/);
    expect(isClientPhoneEvent("sms_sent")).toBe(true);
    expect(isClientPhoneEvent("token_ok")).toBe(false);
    expect(isClientPhoneEvent("+919876543210")).toBe(false);
  });
});

describe("support code shown under the fallback (Firebase's own error, nothing personal)", () => {
  it("shows Firebase's error code", async () => {
    const { supportCode } = await import("@/lib/phone/errors");
    expect(supportCode({ code: "auth/quota-exceeded", message: "Firebase: Error (auth/quota-exceeded)." })).toBe("quota-exceeded");
  });
  it("adds the server's reason when Firebase only says internal-error / invalid-app-credential", async () => {
    const { supportCode } = await import("@/lib/phone/errors");
    expect(supportCode({ code: "auth/internal-error", message: 'Firebase: Error (auth/internal-error). {"error":{"message":"SMS_UNABLE_TO_BE_SENT : region"}}' })).toBe("internal-error · SMS_UNABLE_TO_BE_SENT");
    expect(supportCode({ code: "auth/invalid-app-credential", message: "Firebase: Error (auth/invalid-app-credential)." })).toBe("invalid-app-credential");
  });
  it("never contains digits that could be a phone number, and stays short", async () => {
    const { supportCode } = await import("@/lib/phone/errors");
    const c = supportCode({ code: "auth/internal-error", message: "INVALID_PHONE_NUMBER : +919876543210 TOO_SHORT" });
    expect(c).not.toMatch(/\d{4,}/);
    expect(c.length).toBeLessThanOrEqual(60);
    expect(supportCode(null)).toBe("unknown");
    expect(supportCode({ code: "<script>" })).toBe("unknown");
  });
});
