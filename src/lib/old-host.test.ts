import { describe, expect, it } from "vitest";
import { oldHostRedirect, type OldHostInput } from "./old-host";

const base: OldHostInput = { host: "aangan-haat.vercel.app", method: "GET", pathname: "/p/k7m2qx", search: "?s=qr", vercelEnv: "production", canonical: "https://aanganhaat.com" };
const r = (o: Partial<OldHostInput>) => oldHostRedirect({ ...base, ...o });

describe("S-DOMAIN Part B · old address redirect @critical", () => {
  it("sends the exact old host to the canonical domain, keeping path and query", () => {
    expect(r({})).toBe("https://aanganhaat.com/p/k7m2qx?s=qr");
    expect(r({ pathname: "/", search: "" })).toBe("https://aanganhaat.com/");
    expect(r({ pathname: "/p/k7m2qx/priyas-dance-class", search: "?s=wa&x=a%20b" })).toBe("https://aanganhaat.com/p/k7m2qx/priyas-dance-class?s=wa&x=a%20b");
    expect(r({ host: "AANGAN-HAAT.vercel.app:443", method: "HEAD" })).toBe("https://aanganhaat.com/p/k7m2qx?s=qr");
  });
  it("matches only the exact old host", () => {
    for (const host of ["aangan-haat-git-seg-s-domain-x.vercel.app", "aangan-haat-abc123.vercel.app", "aanganhaat.com", "www.aanganhaat.com", "x.aangan-haat.vercel.app", "aangan-haat.vercel.app.evil.com", "localhost:3100", "", null]) {
      expect(r({ host })).toBeNull();
    }
  });
  it("OLD_HOST_REDIRECT=off switches it off; anything else leaves it on", () => {
    expect(r({ off: "off" })).toBeNull();
    expect(r({ off: " OFF " })).toBeNull();
    expect(r({ off: "" })).toBe("https://aanganhaat.com/p/k7m2qx?s=qr");
    expect(r({ off: "on" })).toBe("https://aanganhaat.com/p/k7m2qx?s=qr");
  });
  it("only on Production", () => {
    for (const vercelEnv of ["preview", "development", undefined]) expect(r({ vercelEnv })).toBeNull();
  });
  it("never touches /api/, /auth/callback or non-GET requests", () => {
    expect(r({ pathname: "/api/csp-report" })).toBeNull();
    expect(r({ pathname: "/api/cron/verification-expiry" })).toBeNull();
    expect(r({ pathname: "/auth/callback", search: "?code=abc" })).toBeNull();
    expect(r({ method: "POST", pathname: "/signin" })).toBeNull();
    expect(r({ pathname: "/auth/google" })).toBe("https://aanganhaat.com/auth/google?s=qr");
  });
  it("never loops or redirects to a bad origin", () => {
    expect(r({ canonical: "https://aangan-haat.vercel.app" })).toBeNull();
    expect(r({ canonical: "http://aanganhaat.com" })).toBeNull();
  });
});
