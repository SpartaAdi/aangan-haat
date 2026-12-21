import { describe, expect, it } from "vitest";
import { canonicalOrigin, CANONICAL_DOMAIN_ORIGIN } from "./origin";
import { pushOrigin } from "./push/config";

const env = (o: Record<string, string>) => o as unknown as NodeJS.ProcessEnv;

describe("S-DOMAIN · canonical origin @critical", () => {
  it("is https://aanganhaat.com without the env var and with it", () => {
    expect(CANONICAL_DOMAIN_ORIGIN).toBe("https://aanganhaat.com");
    expect(canonicalOrigin(env({}))).toBe("https://aanganhaat.com");
    expect(canonicalOrigin(env({ NEXT_PUBLIC_SITE_ORIGIN: "https://aanganhaat.com" }))).toBe("https://aanganhaat.com");
  });
  it("takes a valid https origin, without a trailing slash", () => {
    expect(canonicalOrigin(env({ NEXT_PUBLIC_SITE_ORIGIN: "https://aanganhaat.com/" }))).toBe("https://aanganhaat.com");
    expect(canonicalOrigin(env({ NEXT_PUBLIC_SITE_ORIGIN: " https://www.aanganhaat.com// " }))).toBe("https://www.aanganhaat.com");
  });
  it("an invalid env value never yields http://, a path or junk: it falls back to the canonical domain", () => {
    for (const v of ["http://aanganhaat.com", "https://aanganhaat.com/x", "https://aanganhaat.com?x=1", "https://user@aanganhaat.com", "https://aanganhaat.com:8443", "javascript:alert(1)", "aanganhaat.com", "", "   "]) {
      const o = canonicalOrigin(env({ NEXT_PUBLIC_SITE_ORIGIN: v }));
      expect(o).toBe("https://aanganhaat.com");
      expect(o.startsWith("https://")).toBe(true);
      expect(new URL(o).pathname).toBe("/");
    }
  });
  it("the module value used by share links, QR codes and alerts is a clean https origin", () => {
    // Module-level value is computed from the test env; whatever it is, it must be a bare https origin.
    expect(canonicalOrigin()).toMatch(/^https:\/\/[a-z0-9.-]+\.[a-z]{2,}$/);
  });
  it("Production alerts follow the canonical origin; previews and local keep their own address", () => {
    expect(pushOrigin(env({ VERCEL_ENV: "production" }))).toBe(canonicalOrigin());
    expect(pushOrigin(env({ VERCEL_ENV: "preview", VERCEL_BRANCH_URL: "aangan-haat-git-seg-x.vercel.app" }))).toBe("https://aangan-haat-git-seg-x.vercel.app");
    expect(pushOrigin(env({ PORT: "3100" }))).toBe("http://localhost:3100");
  });
});
