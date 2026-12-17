import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { MADE_FOOD_WORDS, NO_GO_WORDS, isAway, isMadeFood, isNoGo, requestMessage, requestTotal } from "./rules";

const sql = readFileSync(join(process.cwd(), "supabase/migrations/20261225100000_s11b_services.sql"), "utf8");
const serverList = (fn: string) => {
  const at = sql.indexOf(`function private.${fn}(`);
  const start = sql.indexOf("\\y(", at) + 3;
  return sql.slice(start, sql.indexOf(")\\y", start)).split("|");
};

describe("S11b word lists", () => {
  it("are the same on the phone and in the database", () => {
    expect(serverList("service_blocked")).toEqual([...NO_GO_WORDS]);
    expect(serverList("made_food")).toEqual([...MADE_FOOD_WORDS]);
  });
  it("refuse whole words only", () => {
    expect(isNoGo("Physiotherapy at home")).toBe(true);
    expect(isNoGo("Evening daycare")).toBe(true);
    expect(isNoGo("Day care for toddlers")).toBe(true);
    expect(isNoGo("Crèche")).toBe(true);
    expect(isNoGo("Second-hand books")).toBe(true);
    expect(isNoGo("Aromatherapy candles")).toBe(false);
    expect(isNoGo("Blouse stitching", null, undefined)).toBe(false);
    expect(isMadeFood("Mango achaar")).toBe(true);
    expect(isMadeFood("Chocolate cake")).toBe(true);
    expect(isMadeFood("Soy candles")).toBe(false);
    expect(isMadeFood("Cakewalk-style planter")).toBe(false);
  });
});

describe("away and request", () => {
  it("away covers its own date, then clears", () => {
    expect(isAway("2026-12-20", "2026-12-20")).toBe(true);
    expect(isAway("2026-12-20", "2026-12-21")).toBe(false);
    expect(isAway(null, "2026-12-21")).toBe(false);
  });
  it("builds the WhatsApp text with items, total, date, place and flat", () => {
    const lines = [
      { name: "Blouse stitching", qty: 2, price: 45000, unit: "per blouse" },
      { name: "Hem", qty: 0, price: 15000 },
    ];
    expect(requestTotal(lines)).toBe(90000);
    const text = requestMessage({
      hello: "Hi Riya, a request from Aangan for Riya Tailoring:",
      lines,
      totalLabel: "Total",
      date: "Sat, 21 Dec",
      dateLabel: "Preferred date",
      place: "At my home",
      placeLabel: "Where",
      fromLabel: "From",
      from: "B14-1203",
      footer: "Sent from Aangan",
    });
    expect(text).toContain("• 2 × Blouse stitching (per blouse) — ₹900");
    expect(text).not.toContain("Hem");
    expect(text).toContain("Total: ₹900");
    expect(text).toContain("Preferred date: Sat, 21 Dec");
    expect(text).toContain("Where: At my home");
    expect(text).toContain("From: B14-1203");
  });
});
