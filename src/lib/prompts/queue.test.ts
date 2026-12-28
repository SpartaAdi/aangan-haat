import { beforeEach, describe, expect, it, vi } from "vitest";
import { asked, claim, empty, may, notNow, opened, saidNo, tapped, VISIT_MS, watchVisit, type Memory } from "./queue";

const DAY = 86_400_000;
const now = Date.parse("2026-12-24T10:00:00+05:30");
const third = (): Memory => ({ days: 3, day: "2026-12-24", no: {} });

describe("one prompt at a time (PLAN.md §12)", () => {
  it("counts different days only, and stops counting at three", () => {
    let m = opened(empty(), "2026-12-24");
    m = opened(m, "2026-12-24");
    expect(m.days).toBe(1);
    m = opened(opened(opened(m, "2026-12-26"), "2027-01-02"), "2027-01-03");
    expect(m).toMatchObject({ days: 3, day: "2027-01-02" });
  });

  it("the install card waits for the third day; the others don't", () => {
    const first = opened(empty(), "2026-12-24");
    expect(may(first, "install", now)).toBe(false);
    expect(may(first, "alerts", now)).toBe(true);
    expect(may(third(), "install", now)).toBe(true);
  });

  it("one ask per visit: nothing else until 30 minutes without a tap", () => {
    let m = asked(third(), "passkey", now);
    expect(may(m, "install", now + 1000)).toBe(false);
    expect(may(m, "passkey", now + 1000)).toBe(true); // the same card may come back after a reload
    m = tapped(m, now + 20 * 60_000);
    expect(may(m, "install", now + 40 * 60_000)).toBe(false); // the tap kept the visit open
    expect(may(m, "install", now + 20 * 60_000 + VISIT_MS + 1)).toBe(true);
  });

  it("Not now: a rest, and after the second one never again", () => {
    let m = saidNo(third(), "install", now);
    expect(may(m, "install", now + 29 * DAY)).toBe(false);
    expect(may(m, "install", now + 31 * DAY)).toBe(true);
    m = saidNo(m, "install", now + 31 * DAY);
    expect(may(m, "install", now + 4000 * DAY)).toBe(false);
    const pk = saidNo(third(), "passkey", now);
    expect(may(pk, "passkey", now + 59 * DAY)).toBe(false);
    expect(may(pk, "passkey", now + 61 * DAY)).toBe(true);
  });

  it("R4b: two different extra tools never ask in one visit; the same one may stay after a reload", () => {
    const m = asked(third(), "tools:waitlist", now);
    expect(may(m, "tools", now + 1000, "tools:poster")).toBe(false);
    expect(may(m, "tools", now + 1000, "tools:reminder")).toBe(false);
    expect(may(m, "alerts", now + 1000)).toBe(false);
    expect(may(m, "tools", now + 1000, "tools:waitlist")).toBe(true);
    expect(may(m, "tools", now + VISIT_MS + 1000, "tools:poster")).toBe(true);
  });

  it("closing the install steps is a rest, not a No", () => {
    let m = saidNo(third(), "install", now, false);
    m = saidNo(m, "install", now + 31 * DAY, false);
    expect(may(m, "install", now + 62 * DAY)).toBe(true);
  });
});

describe("the phone's memory", () => {
  beforeEach(() => localStorage.clear());

  it("the first card takes the visit's place, the next one waits", () => {
    const stop = watchVisit();
    expect(claim("alerts")).toBe(true);
    expect(claim("passkey")).toBe(false);
    expect(claim("alerts")).toBe(true);
    notNow("alerts");
    expect(claim("alerts")).toBe(false);
    stop();
  });

  it("keeps only days, the last ask and the Not nows: no name, page or id", () => {
    watchVisit()();
    claim("alerts");
    notNow("alerts");
    const m = JSON.parse(localStorage.getItem("aangan.prompts.v1")!) as Memory;
    expect(Object.keys(m).sort()).toEqual(["asked", "day", "days", "no", "quiet"]);
  });

  it("a phone that stores nothing still shows only one card, and nothing breaks", async () => {
    vi.resetModules(); // a fresh page: the page's own memory is empty too
    const { claim } = await import("./queue");
    const get = vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    const set = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(claim("alerts")).toBe(true);
    expect(claim("passkey")).toBe(false);
    get.mockRestore();
    set.mockRestore();
  });
});
