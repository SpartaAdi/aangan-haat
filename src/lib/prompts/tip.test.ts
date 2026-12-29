import { beforeEach, describe, expect, it, vi } from "vitest";
import { asked, claim, empty, may, saidNo, tapped, VISIT_MS } from "./queue";
import { claimTip, closeTip, TIP_REST_DAYS, tipTurn } from "./tip";

const DAY = 86_400_000;
const now = Date.parse("2026-12-29T10:00:00+05:30");

describe("a tip on a quiet Today (PLAN.md §12, place 5)", () => {
  it("comes, stays for the visit, and the next one waits 15 days", () => {
    const one = tipTurn(empty(), now);
    expect(one.show).toBe(true);
    expect(tipTurn(one.m, now + 60_000).show).toBe(true); // Fees and back: it still stands there
    const later = tapped(one.m, now + 60_000);
    expect(tipTurn(later, now + 60_000 + VISIT_MS + 1).show).toBe(false); // the next visit
    expect(tipTurn(later, now + TIP_REST_DAYS * DAY - 1).show).toBe(false);
    expect(tipTurn(later, now + TIP_REST_DAYS * DAY + 1).show).toBe(true);
  });
  it("takes the visit's one place, and never takes it from another card", () => {
    const { m } = tipTurn(empty(), now);
    expect(may(m, "alerts", now + 1000)).toBe(false);
    expect(may(m, "tools", now + 1000)).toBe(false);
    for (const id of ["alerts", "install", "passkey", "tools"] as const) expect(tipTurn(asked(empty(), id, now), now + 1000).show, id).toBe(false);
  });
  it("shown or not, it leaves the others' own Not now alone", () => {
    const m = saidNo(empty(), "alerts", now);
    expect(tipTurn(m, now + 2 * VISIT_MS).m.no.alerts).toEqual(m.no.alerts);
  });

  describe("in the browser", () => {
    beforeEach(() => {
      const kept = new Map<string, string>();
      vi.stubGlobal("localStorage", { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) });
      return () => vi.unstubAllGlobals();
    });
    it("OK puts it away for this visit; it keeps no name of the tip", () => {
      expect(claimTip()).toBe(true);
      closeTip();
      expect(claimTip()).toBe(false);
      expect(claim("tools", "reminder")).toBe(false); // the visit's place is used
      const kept = localStorage.getItem("aangan.prompts.v1")!;
      expect(Object.keys(JSON.parse(kept).no)).toEqual(["tip"]);
    });
  });
});
