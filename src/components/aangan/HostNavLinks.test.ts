import { describe, expect, it } from "vitest";
import { hostNavHiddenOn, hostTabFor } from "./HostNavLinks";

describe("host bar (S7d)", () => {
  it("hides only on the five task screens with their own pinned bar", () => {
    for (const p of ["/host/attendance/b1/2026-12-11", "/host/batches/new", "/host/batches/b1/add", "/host/batches/b1/edit", "/host/batches/b1/time"]) {
      expect(hostNavHiddenOn(p), p).toBe(true);
    }
    for (const p of [
      "/host",
      "/host/today",
      "/host/fees",
      "/host/attendance",
      "/host/attendance/b1/2026-12-11/tell",
      "/host/batches",
      "/host/batches/b1",
      "/host/photos",
      "/host/bio",
      "/host/poster",
      "/host/publish",
      "/host/states",
      "/host/when",
      "/host/pages",
    ]) {
      expect(hostNavHiddenOn(p), p).toBe(false);
    }
  });

  it("Fees and attendance light Today; page editing lights Your page; Profile lights More", () => {
    expect(hostTabFor("/host/fees")).toBe("today");
    expect(hostTabFor("/host/attendance")).toBe("today");
    expect(hostTabFor("/host/attendance/b1/2026-12-11/tell")).toBe("today");
    expect(hostTabFor("/host/today")).toBe("today");
    expect(hostTabFor("/host/message")).toBe("today"); // S8: the Message tile lives on Today
    expect(hostNavHiddenOn("/host/message")).toBe(false); // its Send button isn't pinned
    for (const p of ["/host", "/host/pages", "/host/batches", "/host/batches/b1", "/host/photos", "/host/bio", "/host/poster", "/host/publish", "/host/states", "/host/when"]) {
      expect(hostTabFor(p), p).toBe("page");
    }
    expect(hostTabFor("/profile")).toBe("more");
    expect(hostTabFor("/")).toBe(null);
  });
});
