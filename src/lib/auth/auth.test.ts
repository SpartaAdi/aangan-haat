import { describe, expect, it, vi } from "vitest";
import { hasRequiredConsent, CONSENT_VERSION } from "@/lib/consent";
import { FakeSmsAdapter, FAKE_SMS_CODE, VerifyNowSmsAdapter, getSmsAdapter } from "@/lib/adapters/phone-verify";
import { lastSignInSeconds, nextStep, parseIntent, safeNext, safeReturn, signInTooOld, MAX_SIGN_IN_AGE_SECONDS } from "./flow";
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

describe("VerifyNow adapter (Message Central API, mocked)", () => {
  const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

  it("gets a token, sends with otpLength 6 and returns the verificationId", async () => {
    const calls: string[] = [];
    const http = vi.fn(async (url: string | URL | Request) => {
      const u = String(url);
      calls.push(u);
      if (u.includes("/auth/v1/authentication/token")) return json(200, { status: 200, token: "tok" });
      return json(200, { responseCode: 200, message: "SUCCESS", data: { verificationId: 987, responseCode: "200" } });
    });
    const a = new VerifyNowSmsAdapter("C-1", "a2V5", http as unknown as typeof fetch);
    expect(await a.send("919876543210")).toEqual({ ok: true, ref: "987" });
    const send = new URL(calls[1]!);
    expect(send.pathname).toBe("/verification/v3/send");
    expect(send.searchParams.get("mobileNumber")).toBe("9876543210");
    expect(send.searchParams.get("countryCode")).toBe("91");
    expect(send.searchParams.get("otpLength")).toBe("6");
    expect(send.searchParams.get("flowType")).toBe("SMS");
  });

  it("maps validate results: completed → ok, 702 → wrong, 705 → expired, 800 → too many", async () => {
    const reply = (rc: number, status = "VERIFICATION_FAILED") =>
      vi.fn(async (url: string | URL | Request) =>
        String(url).includes("token") ? json(200, { token: "t" }) : json(rc === 200 ? 200 : 400, { responseCode: rc, data: { responseCode: rc, verificationStatus: status } }),
      );
    const mk = (f: ReturnType<typeof reply>) => new VerifyNowSmsAdapter("C", "K", f as unknown as typeof fetch);
    expect(await mk(reply(200, "VERIFICATION_COMPLETED")).verify("919876543210", "1", "1234")).toBe("ok");
    expect(await mk(reply(702)).verify("919876543210", "1", "1234")).toBe("wrong_code");
    expect(await mk(reply(705)).verify("919876543210", "1", "1234")).toBe("expired");
    expect(await mk(reply(800)).verify("919876543210", "1", "1234")).toBe("too_many");
  });

  it("returns an error (not a crash) when the network fails", async () => {
    const a = new VerifyNowSmsAdapter("C", "K", (async () => {
      throw new Error("offline");
    }) as unknown as typeof fetch);
    expect(await a.send("919876543210")).toEqual({ ok: false, reason: "error" });
  });
});

describe("which SMS adapter runs", () => {
  it("VerifyNow when its keys are set", () => {
    expect(getSmsAdapter({ MESSAGE_CENTRAL_CUSTOMER_ID: "C", MESSAGE_CENTRAL_KEY: "K", SUPABASE_URL: "https://x.supabase.co", SUPABASE_PUBLISHABLE_KEY: "p" } as unknown as NodeJS.ProcessEnv).name).toBe("verifynow");
  });
  it("VerifyNow also with the plain account password (encoded on the server)", () => {
    expect(getSmsAdapter({ MESSAGE_CENTRAL_CUSTOMER_ID: "C", MESSAGE_CENTRAL_PASSWORD: "p@ss wörd", SUPABASE_URL: "https://x.supabase.co", SUPABASE_PUBLISHABLE_KEY: "p" } as unknown as NodeJS.ProcessEnv).name).toBe("verifynow");
  });
  it("the fake only against a local Supabase", () => {
    expect(getSmsAdapter({ SUPABASE_URL: "http://127.0.0.1:54321", SUPABASE_PUBLISHABLE_KEY: "p" } as unknown as NodeJS.ProcessEnv).name).toBe("fake");
  });
  it("never the fake on a hosted Supabase (preview / production): it refuses instead", () => {
    expect(() => getSmsAdapter({ SUPABASE_URL: "https://x.supabase.co", SUPABASE_PUBLISHABLE_KEY: "p" } as unknown as NodeJS.ProcessEnv)).toThrow(/not configured/);
  });
  it("fake accepts only its fixed code", async () => {
    const f = new FakeSmsAdapter();
    expect(await f.verify("91", "r", FAKE_SMS_CODE)).toBe("ok");
    expect(await f.verify("91", "r", "000000")).toBe("wrong_code");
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
    // After the first-open language choice, a shared sign-in link must land on sign-in.
    expect(safeReturn("/signin?as=host")).toBe("/signin?as=host");
    expect(safeReturn("//evil.example")).toBe("/welcome");
    expect(safeReturn("/auth/callback?code=x")).toBe("/welcome");
    expect(safeReturn("/api/auth/sms-hook")).toBe("/welcome");
    expect(parseIntent(JSON.stringify({ as: "host", next: "//x" }))).toEqual({ as: "host", next: "/" });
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
