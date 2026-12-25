import { describe, expect, it } from "vitest";
import { screenName } from "./screen-name";

describe("the screen's name for help counts", () => {
  it.each([
    ["/", "home"],
    ["/host/fees", "host-fees"],
    ["/host/attendance/8f14e45f-ceea-467a-9575-0a1b2c3d4e5f/2026-12-05", "host-attendance"],
    ["/activities/8f14e45f-ceea-467a-9575-0a1b2c3d4e5f", "activities"],
    ["/profile/settings", "profile-settings"],
    ["/dev/ui", "other"],
  ])("%s → %s", (path, name) => expect(screenName(path)).toBe(name));

  it("never a host's page name, a code or a key", () => {
    expect(screenName("/p/ab12cd/neha-dance-classes")).toBe("p");
    expect(screenName("/p/ab12cd/events")).toBe("p"); // a page can be called anything, even one of our own words
    expect(screenName("/join/not-a-real-key-000000000000000000")).toBe("join");
    expect(screenName("/aarav")).toBe("other");
  });
});
