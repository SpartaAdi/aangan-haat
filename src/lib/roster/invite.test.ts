import { describe, expect, it } from "vitest";
import { invitesOn, isInviteToken, testToolsOn } from "./invite";

describe("invite helpers", () => {
  it("token shape", () => {
    expect(isInviteToken("A".repeat(32))).toBe(true);
    expect(isInviteToken("A".repeat(31))).toBe(false);
    expect(isInviteToken("A".repeat(31) + "/")).toBe(false);
  });
  it("kill switch defaults on", () => {
    expect(invitesOn({} as NodeJS.ProcessEnv)).toBe(true);
    expect(invitesOn({ ROSTER_INVITES: "off" } as unknown as NodeJS.ProcessEnv)).toBe(false);
  });
  it("test tools need preview AND the switch", () => {
    expect(testToolsOn({ VERCEL_ENV: "preview", ROSTER_TEST_TOOLS: "on" } as unknown as NodeJS.ProcessEnv)).toBe(true);
    expect(testToolsOn({ VERCEL_ENV: "production", ROSTER_TEST_TOOLS: "on" } as unknown as NodeJS.ProcessEnv)).toBe(false);
    expect(testToolsOn({ ROSTER_TEST_TOOLS: "on" } as unknown as NodeJS.ProcessEnv)).toBe(false);
    expect(testToolsOn({ VERCEL_ENV: "preview" } as unknown as NodeJS.ProcessEnv)).toBe(false);
  });
});
