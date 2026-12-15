import { describe, expect, it } from "vitest";
import { hostTabFor } from "./HostNavLinks";

// S10d: the bar no longer hides on any screen (only while the keyboard is open: e2e S10d-4), so S7d's
// "hides only on the five task screens" check went with the rule it tested.
describe("host bar (S7d)", () => {
  it("Fees and attendance light Today; page editing lights Your page; Profile lights More", () => {
    expect(hostTabFor("/host/fees")).toBe("today");
    expect(hostTabFor("/host/attendance")).toBe("today");
    expect(hostTabFor("/host/attendance/b1/2026-12-11/tell")).toBe("today");
    expect(hostTabFor("/host/today")).toBe("today");
    expect(hostTabFor("/host/message")).toBe("today"); // S8: the Message tile lives on Today
    for (const p of ["/host", "/host/pages", "/host/batches", "/host/batches/b1", "/host/photos", "/host/bio", "/host/poster", "/host/publish", "/host/states", "/host/when"]) {
      expect(hostTabFor(p), p).toBe("page");
    }
    expect(hostTabFor("/profile")).toBe("more");
    expect(hostTabFor("/")).toBe(null);
  });
});
