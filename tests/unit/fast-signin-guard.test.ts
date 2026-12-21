import { describe, expect, it } from "vitest";
import { assertLocalSupabase } from "../e2e/fast-signin-guard";

/** S-TEST · the fast test sign-in can never reach Preview or Production. */
describe("fastSignIn guard", () => {
  it("allows the local Supabase only", () => {
    expect(assertLocalSupabase("http://127.0.0.1:54321")).toBe("http://127.0.0.1:54321");
    expect(assertLocalSupabase("http://localhost:54321")).toBe("http://localhost:54321");
  });
  it.each([undefined, "", "not a url", "https://abcd.supabase.co", "https://127.0.0.1.evil.com", "http://localhost.evil.com:54321", "https://aangan-preview.supabase.co"])(
    "refuses %s",
    (url) => expect(() => assertLocalSupabase(url)).toThrow(/fastSignIn/),
  );
});
