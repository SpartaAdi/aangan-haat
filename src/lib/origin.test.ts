import { describe, expect, it } from "vitest";
import { canonicalOrigin } from "./origin";

describe("S10c Part I · canonical origin from config", () => {
  it("is the Vercel address until the domain is switched", () => {
    expect(canonicalOrigin({} as NodeJS.ProcessEnv)).toBe("https://aangan-haat.vercel.app");
  });
  it("takes a valid https origin, without a trailing slash", () => {
    expect(canonicalOrigin({ NEXT_PUBLIC_SITE_ORIGIN: "https://aanganhaat.com/" } as unknown as NodeJS.ProcessEnv)).toBe("https://aanganhaat.com");
  });
  it("ignores anything else (http, paths, junk)", () => {
    for (const v of ["http://aanganhaat.com", "https://aanganhaat.com/x", "javascript:alert(1)", ""]) expect(canonicalOrigin({ NEXT_PUBLIC_SITE_ORIGIN: v } as unknown as NodeJS.ProcessEnv)).toBe("https://aangan-haat.vercel.app");
  });
});
