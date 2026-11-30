import { describe, expect, it } from "vitest";
import { adminGate, ADMIN_TOTP_MAX_AGE_S, isSixDigits, lastTotpSeconds, totpFresh } from "./rules";

const now = 1_800_000_000;
const amr = (age: number) => [{ method: "otp", timestamp: now - 99_999 }, { method: "totp", timestamp: now - age }];
const base = { signedIn: true, hasRole: true, aal: "aal2" as const, amr: amr(60), totpFactorId: "f1", nowSeconds: now };

describe("admin gate", () => {
  it("hides /admin from guests and non-admins", () => {
    expect(adminGate({ ...base, signedIn: false })).toBe("hidden");
    expect(adminGate({ ...base, hasRole: false })).toBe("hidden");
  });
  it("asks an admin without a factor to set one up", () => {
    expect(adminGate({ ...base, totpFactorId: null, aal: "aal1", amr: [] })).toBe("enrol");
  });
  it("asks for the code at aal1, or when the code is 12 h old", () => {
    expect(adminGate({ ...base, aal: "aal1" })).toBe("code");
    expect(adminGate({ ...base, amr: amr(ADMIN_TOTP_MAX_AGE_S) })).toBe("code");
    expect(adminGate({ ...base, amr: amr(ADMIN_TOTP_MAX_AGE_S - 1) })).toBe("ok");
  });
  it("reads only TOTP steps from amr", () => {
    expect(lastTotpSeconds([{ method: "otp", timestamp: 5 }])).toBeNull();
    expect(lastTotpSeconds("x")).toBeNull();
    expect(totpFresh([{ method: "passkey", timestamp: now }], now)).toBe(false);
  });
  it("accepts exactly six digits", () => {
    expect(isSixDigits("123456")).toBe(true);
    expect(isSixDigits("12345")).toBe(false);
    expect(isSixDigits("12345a")).toBe(false);
  });
});
