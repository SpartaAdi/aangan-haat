import { describe, expect, it, vi } from "vitest";
import { FakeAuthAdapter, FAKE_CODE } from "@/lib/adapters/auth";
import { signInTooOld, MAX_SIGN_IN_AGE_SECONDS } from "./flow";
import {
  deviceFromUserAgent,
  passkeyAccountLabel,
  withAccountLabel,
  isPasskeyDevice,
  OFFER_SNOOZE_MS,
  offerSnoozed,
  passkeyFailureFromBrowser,
  passkeyFailureFromSupabase,
  passkeyMode,
  passkeySignInOffered,
  passkeysAllowedFor,
  supportCode,
} from "./passkey";
import { isChallengeId, isCredentialJSON } from "./passkey-server";
import { CLIENT_PASSKEY_EVENTS, isClientAuthEvent, SERVER_PASSKEY_EVENTS } from "./phone-events";

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies: vi.fn(), headers: vi.fn() }));

const ME = "0b6c3a7e-1111-4222-8333-444455556666";

describe("PASSKEYS flag", () => {
  it("is off unless set to exactly on / allowlist (default off)", () => {
    expect(passkeyMode({})).toBe("off");
    expect(passkeyMode({ PASSKEYS: "yes" })).toBe("off");
    expect(passkeyMode({ PASSKEYS: " ON " })).toBe("on");
    expect(passkeyMode({ PASSKEYS: "allowlist" })).toBe("allowlist");
  });
  it("off hides everything, for everyone", () => {
    expect(passkeySignInOffered({ PASSKEYS: "off" })).toBe(false);
    expect(passkeysAllowedFor(ME, { PASSKEYS: "off", PASSKEYS_ALLOWLIST: ME })).toBe(false);
  });
  it("allowlist: only listed users may register; the sign-in button shows for all", () => {
    const env = { PASSKEYS: "allowlist", PASSKEYS_ALLOWLIST: ` ${ME.toUpperCase()} , other-id ` };
    expect(passkeysAllowedFor(ME, env)).toBe(true);
    expect(passkeysAllowedFor("someone-else", env)).toBe(false);
    expect(passkeysAllowedFor(ME, { PASSKEYS: "allowlist" })).toBe(false);
    expect(passkeySignInOffered(env)).toBe(true);
  });
  it("on: every signed-in user; never a guest", () => {
    expect(passkeysAllowedFor(ME, { PASSKEYS: "on" })).toBe(true);
    expect(passkeysAllowedFor(null, { PASSKEYS: "on" })).toBe(false);
  });
});

describe("device name (type only, never the user agent)", () => {
  it.each([
    ["Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15", "iphone"],
    ["Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X)", "ipad"],
    ["Mozilla/5.0 (Linux; Android 14; Pixel 5) Chrome/140", "android"],
    ["Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/140", "computer"],
    [null, "computer"],
  ])("%s → %s", (ua, want) => {
    expect(deviceFromUserAgent(ua)).toBe(want);
  });
  it("only known types are shown by name", () => {
    expect(isPasskeyDevice("android")).toBe(true);
    expect(isPasskeyDevice("Passkey")).toBe(false);
  });
});

describe("failures map to one short line", () => {
  it("a removed passkey reads as not_found under either Supabase code", () => {
    expect(passkeyFailureFromSupabase("webauthn_credential_not_found")).toBe("not_found");
    expect(passkeyFailureFromSupabase("webauthn_verification_failed")).toBe("not_found");
  });
  it("limit, expiry, rate limit, unknown beta errors", () => {
    expect(passkeyFailureFromSupabase("too_many_passkeys")).toBe("limit");
    expect(passkeyFailureFromSupabase("webauthn_challenge_expired")).toBe("expired");
    expect(passkeyFailureFromSupabase(undefined, 429)).toBe("rate_limited");
    expect(passkeyFailureFromSupabase("something_new_in_the_beta", 500)).toBe("failed");
  });
  it("browser: cancel / timeout / same device / unsupported", () => {
    expect(passkeyFailureFromBrowser("NotAllowedError")).toBe("cancelled");
    expect(passkeyFailureFromBrowser("AbortError")).toBe("cancelled");
    expect(passkeyFailureFromBrowser("InvalidStateError")).toBe("already");
    expect(passkeyFailureFromBrowser("SecurityError")).toBe("unsupported");
    expect(passkeyFailureFromBrowser("Weird")).toBe("failed");
  });
  it("support codes are short and plain", () => {
    expect(supportCode("webauthn_verification_failed")).toBe("webauthn_verification_failed");
    expect(supportCode("<script>")).toBeUndefined();
  });
});

describe("offer: not again for 30 days after Not now", () => {
  const now = 1_800_000_000_000;
  it("snoozed inside 30 days, offered after", () => {
    expect(offerSnoozed(null, now)).toBe(false);
    expect(offerSnoozed(String(now - 1000), now)).toBe(true);
    expect(offerSnoozed(String(now - OFFER_SNOOZE_MS - 1), now)).toBe(false);
    expect(offerSnoozed("junk", now)).toBe(false);
  });
});

describe("server input checks", () => {
  const cred = { id: "abc", rawId: "abc", type: "public-key", response: { clientDataJSON: "x" } };
  it("accepts a serialized credential, refuses junk and huge bodies", () => {
    expect(isCredentialJSON(cred)).toBe(true);
    expect(isCredentialJSON({ ...cred, type: "password" })).toBe(false);
    expect(isCredentialJSON([cred])).toBe(false);
    expect(isCredentialJSON({ ...cred, response: { big: "x".repeat(30_000) } })).toBe(false);
  });
  it("challenge ids look like ids", () => {
    expect(isChallengeId("0b6c3a7e-1111-4222-8333-444455556666")).toBe(true);
    expect(isChallengeId("../../etc")).toBe(false);
  });
});

describe("counts", () => {
  it("every passkey event fits the count table's name rule", () => {
    for (const e of [...SERVER_PASSKEY_EVENTS, ...CLIENT_PASSKEY_EVENTS]) expect(e).toMatch(/^[a-z_]{1,32}$/);
  });
  it("the browser may report the offer and cancel events, not server outcomes", () => {
    expect(isClientAuthEvent("pk_offer_shown")).toBe(true);
    expect(isClientAuthEvent("pk_signin_cancelled")).toBe(true);
    expect(isClientAuthEvent("pk_signin_ok")).toBe(false);
    expect(isClientAuthEvent("pk_registered")).toBe(false);
    expect(isClientAuthEvent("sms_sent")).toBe(true);
  });
});

describe("12-month rule with a passkey sign-in", () => {
  it("reads the passkey amr timestamp like any other method", () => {
    const now = 1_800_000_000;
    expect(signInTooOld([{ method: "passkey", timestamp: now - 10 }], now)).toBe(false);
    expect(signInTooOld([{ method: "passkey", timestamp: now - MAX_SIGN_IN_AGE_SECONDS - 1 }], now)).toBe(true);
  });
});

describe("fake adapter: register → sign out → passkey sign-in → remove → falls back", () => {
  it("round trip", async () => {
    const a = new FakeAuthAdapter();
    expect((await a.passkeyRegisterOptions()).ok).toBe(false); // signed out
    await a.verifyPhoneCode("919876543210", FAKE_CODE);
    const start = await a.passkeyRegisterOptions();
    if (!start.ok) throw new Error("start");
    const reg = await a.passkeyRegisterVerify(start.challengeId, {}, "iphone");
    if (!reg.ok) throw new Error("reg");
    await a.signOut();
    expect((await a.passkeySignInVerify("c", { id: reg.id })).ok).toBe(true);
    expect((await a.getSession())?.userId).toBe("fake-919876543210");
    expect((await a.removePasskey(reg.id)).ok).toBe(true);
    await a.signOut();
    const again = await a.passkeySignInVerify("c", { id: reg.id });
    expect(again).toEqual({ ok: false, reason: "not_found", detail: "webauthn_verification_failed" });
  });
});

describe("passkeyAccountLabel (S3a polish)", () => {
  it("uses the first name + brand", () => {
    expect(passkeyAccountLabel("Priya Sharma", "Aangan Haat")).toBe("Priya · Aangan Haat");
    expect(passkeyAccountLabel("  प्रिया  शर्मा ", "Aangan Haat")).toBe("प्रिया · Aangan Haat");
  });
  it("falls back to the brand, never a number or email", () => {
    expect(passkeyAccountLabel(null, "Aangan Haat")).toBe("Aangan Haat");
    expect(passkeyAccountLabel("   ", "Aangan Haat")).toBe("Aangan Haat");
    expect(passkeyAccountLabel("919811100000", "Aangan Haat")).toBe("Aangan Haat");
    expect(passkeyAccountLabel("a@b.in", "Aangan Haat")).toBe("Aangan Haat");
  });
  it("caps very long names", () => {
    expect(passkeyAccountLabel("x".repeat(80), "B")).toBe(`${"x".repeat(32)} · B`);
  });
  it("replaces only name/displayName, keeps user.id", () => {
    const out = withAccountLabel({ challenge: "c", user: { id: "u1", name: "919800000000", displayName: "" } }, "P · A");
    expect(out).toEqual({ challenge: "c", user: { id: "u1", name: "P · A", displayName: "P · A" } });
    expect(withAccountLabel({ challenge: "c" }, "x")).toEqual({ challenge: "c" });
  });
});

describe("passkeys on an account with an authenticator app (S3a admins)", () => {
  it("maps Supabase's insufficient_aal to needs_code", () => {
    expect(passkeyFailureFromSupabase("insufficient_aal", 403)).toBe("needs_code");
  });
});
