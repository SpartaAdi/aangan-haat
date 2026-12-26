import { describe, expect, it, vi } from "vitest";
import { hasRequiredConsent, CONSENT_VERSION } from "@/lib/consent";
import { lastSignInSeconds, movedAddress, nextStep, parseIntent, safeNext, signInTooOld, MAX_SIGN_IN_AGE_SECONDS } from "./flow";
import { openOtp, sealOtp } from "./sms-crypto";
import { signWebhook, verifyWebhook } from "./webhook";

vi.mock("server-only", () => ({}));

const SECRET = `v1,whsec_${Buffer.from("0123456789abcdef0123456789abcdef").toString("base64")}`;

describe("Send SMS Hook signature (Standard Webhooks)", () => {
  const body = JSON.stringify({ sms: { otp: "111111", phone: "919876543210" } });
  const now = 1_800_000_000;
  const headers = (sig: string, ts = now) => ({ id: "msg_1", timestamp: String(ts), signature: sig });

  it("accepts a correctly signed request", () => {
    expect(verifyWebhook(SECRET, headers(signWebhook(SECRET, "msg_1", now, body)), body, now)).toBe(true);
  });
  it("rejects a tampered body, a wrong secret, a missing header and an old timestamp", () => {
    const sig = signWebhook(SECRET, "msg_1", now, body);
    expect(verifyWebhook(SECRET, headers(sig), body.replace("111111", "222222"), now)).toBe(false);
    expect(verifyWebhook(`v1,whsec_${Buffer.from("x".repeat(32)).toString("base64")}`, headers(sig), body, now)).toBe(false);
    expect(verifyWebhook(SECRET, { id: null, timestamp: String(now), signature: sig }, body, now)).toBe(false);
    expect(verifyWebhook(SECRET, headers(signWebhook(SECRET, "msg_1", now - 600, body), now - 600), body, now)).toBe(false);
    expect(verifyWebhook("", headers(sig), body, now)).toBe(false);
  });
  it("accepts any one of several space-separated signatures", () => {
    const sig = signWebhook(SECRET, "msg_1", now, body);
    expect(verifyWebhook(SECRET, headers(`v1,AAAA ${sig}`), body, now)).toBe(true);
  });
});

describe("stored Supabase code is encrypted", () => {
  it("round-trips, never contains the code in clear, and differs every time", () => {
    const a = sealOtp(SECRET, "482913");
    const b = sealOtp(SECRET, "482913");
    expect(a).not.toContain("482913");
    expect(a).not.toBe(b);
    expect(openOtp(SECRET, a)).toBe("482913");
  });
  it("fails closed with the wrong key or a tampered value", () => {
    const sealed = sealOtp(SECRET, "482913");
    expect(openOtp(`v1,whsec_${Buffer.from("y".repeat(32)).toString("base64")}`, sealed)).toBeNull();
    expect(openOtp(SECRET, sealed.slice(0, -2) + "AA")).toBeNull();
    expect(openOtp(SECRET, "garbage")).toBeNull();
  });
});

describe("sign-in flow", () => {
  const granted = [
    { purpose: "adult_declaration", granted: true, text_version: CONSENT_VERSION },
    { purpose: "terms_privacy", granted: true, text_version: CONSENT_VERSION },
  ];
  const resident = { as: "resident" as const, next: "/" };
  const host = { as: "host" as const, next: "/" };

  it("name → consent → mobile → finish", () => {
    expect(nextStep({ fullName: null, phone: "91", consents: [] }, resident, false)).toBe("name");
    expect(nextStep({ fullName: "Asha", phone: "91", consents: [] }, resident, false)).toBe("consent");
    expect(nextStep({ fullName: "Asha", phone: null, consents: granted }, resident, false)).toBe("mobile");
    expect(nextStep({ fullName: "Asha", phone: null, consents: granted }, resident, true)).toBe("finish");
    expect(nextStep({ fullName: "Asha", phone: "91", consents: granted }, resident, false)).toBe("finish");
  });
  it("hosts can't skip the mobile number", () => {
    expect(nextStep({ fullName: "Asha", phone: null, consents: granted }, host, true)).toBe("mobile");
  });
  it("declining 18+ (or old wording) means no account yet", () => {
    expect(hasRequiredConsent([{ ...granted[0]!, granted: false }, granted[1]!])).toBe(false);
    expect(hasRequiredConsent(granted.map((g) => ({ ...g, text_version: "old" })))).toBe(false);
    expect(hasRequiredConsent([granted[0]!])).toBe(false);
    expect(hasRequiredConsent(granted)).toBe(true);
  });
  it("next= only goes to same-site pages", () => {
    expect(safeNext("/listing/1")).toBe("/listing/1");
    expect(safeNext("https://evil.example")).toBe("/");
    expect(safeNext("//evil.example")).toBe("/");
    expect(safeNext("/\\evil")).toBe("/");
    expect(safeNext("/signin/name")).toBe("/");
    expect(parseIntent("not json")).toEqual({ as: "resident", next: "/" });
    expect(parseIntent(JSON.stringify({ as: "host", next: "//x" }))).toEqual({ as: "host", next: "/" });
  });
  it("S12b F1: a tab, newline or space after the first slash can't turn next= into another site", () => {
    for (const bad of ["/\t/evil.example", "/\n/evil.example", "/\r/evil.example", "/ /evil.example", "/\u0000/evil.example", "/\\/evil.example"]) {
      const s = bad;
      expect(safeNext(s), JSON.stringify(s)).toBe("/");
    }
    // Encoded forms stay paths on this site (the browser never decodes them into a new host).
    expect(new URL(safeNext("/%09/evil.example"), "https://aangan.example").origin).toBe("https://aangan.example");
    expect(safeNext("/host/agreement?next=%2Fhost%2Fpublish")).toBe("/host/agreement?next=%2Fhost%2Fpublish");
  });
});

describe("R3a · the first-open screens are gone", () => {
  it("their four addresses open Home; a host's set-up and everything else stay", () => {
    for (const p of ["/language", "/welcome", "/onboarding", "/onboarding/resident"]) expect(movedAddress(p, "?next=%2Fprofile&s=2"), p).toEqual({ pathname: "/", search: "" });
    for (const p of ["/", "/onboarding/host", "/languages", "/signin", "/signin/email", "/p/abc", "/profile"]) expect(movedAddress(p, "?a=1"), p).toBeNull();
  });
  it("the old mobile screen opens sign-in and keeps who it is for and where they were going", () => {
    expect(movedAddress("/signin/phone", "?as=host&next=%2Fjoin%2Fabc")).toEqual({ pathname: "/signin", search: "?as=host&next=%2Fjoin%2Fabc" });
    expect(movedAddress("/signin/phone")).toEqual({ pathname: "/signin", search: "" });
  });
});

describe("12-month sign-in rule", () => {
  const now = 2_000_000_000;
  it("reads the latest sign-in time from the token", () => {
    expect(lastSignInSeconds([{ method: "otp", timestamp: 10 }, { method: "oauth", timestamp: 20 }])).toBe(20);
    expect(lastSignInSeconds(undefined)).toBeNull();
    // S3a: an admin TOTP step is not a sign-in.
    expect(lastSignInSeconds([{ method: "otp", timestamp: 10 }, { method: "totp", timestamp: 99 }])).toBe(10);
  });
  it("stays signed in up to 365 days, asks again after", () => {
    expect(signInTooOld([{ method: "otp", timestamp: now - MAX_SIGN_IN_AGE_SECONDS + 60 }], now)).toBe(false);
    expect(signInTooOld([{ method: "otp", timestamp: now - MAX_SIGN_IN_AGE_SECONDS - 60 }], now)).toBe(true);
    expect(signInTooOld(undefined, now)).toBe(false);
  });
});
