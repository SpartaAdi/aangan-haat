import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { isBlockedFood as importBlocked } from "@/lib/concierge/parse";
import { FOOD_BLOCKED_WORDS, cleanFssai, isBlockedFood, orderMessage, orderTotal, rupees, splitFlat, toPaise } from "./rules";

describe("food exclusions (one list)", () => {
  it("refuses meat, fish and infant food as whole words", () => {
    expect(isBlockedFood("Chicken biryani")).toBe(true);
    expect(isBlockedFood("Fish fry")).toBe(true);
    expect(isBlockedFood("Non-veg thali")).toBe(true);
    expect(isBlockedFood("Baby food puree")).toBe(true);
    expect(isBlockedFood("Fisherman's pie (veg)")).toBe(false);
    expect(isBlockedFood("Eggless cake", null)).toBe(false);
  });
  it("the S3b import uses the same list", () => {
    for (const s of ["Mutton curry", "Prawn pickle", "Paneer tikka"]) expect(importBlocked(s)).toBe(isBlockedFood(s));
  });
  it("matches the server's list word for word", () => {
    const sql = readFileSync(join(process.cwd(), "supabase/migrations/20261223100000_s11a_food.sql"), "utf8");
    const start = sql.indexOf("\\y(") + 3;
    const list = sql.slice(start, sql.indexOf(")\\y", start));
    const server = list.replace("non[[:space:]-]?veg", "non[\\s-]?veg").split("|");
    expect(server).toEqual([...FOOD_BLOCKED_WORDS]);
  });
});

describe("money and numbers", () => {
  it("rupees", () => {
    expect(rupees(25000)).toBe("₹250");
    expect(rupees(125050)).toBe("₹1,250.50");
  });
  it("toPaise", () => {
    expect(toPaise("250")).toBe(25000);
    expect(toPaise("₹ 1,200.5")).toBe(120050);
    expect(toPaise("abc")).toBeNull();
    expect(toPaise("")).toBeNull();
  });
  it("cleanFssai", () => {
    expect(cleanFssai("1234 5678 9012 34")).toBe("12345678901234");
    expect(cleanFssai("1234567890123")).toBeNull();
  });
  it("splitFlat", () => {
    expect(splitFlat("b2-102")).toEqual({ tower: "B2", flat: "102" });
    expect(splitFlat("A 6 1204")).toEqual({ tower: "A6", flat: "1204" });
    expect(splitFlat("C1-1")).toBeNull();
  });
});

describe("order message", () => {
  const lines = [
    { name: "Chocolate cake", qty: 1, price: 50000, unit: "1 kg" },
    { name: "Nankhatai", qty: 2, price: 25000 },
    { name: "Plum cake", qty: 0, price: 60000 },
  ];
  it("lists items, total, pickup and the resident's flat; skips zero quantities", () => {
    const text = orderMessage({
      hello: "Hi Asha, I'd like to order from Asha's Bakes:",
      lines,
      totalLabel: "Total",
      pickupLabel: "Pickup",
      pickup: "Sat 21 Dec, 5 PM",
      fromLabel: "From",
      from: "B2-102",
      footer: "Sent from Aangan Haat",
    });
    expect(text).toContain("• 1 × Chocolate cake (1 kg) — ₹500");
    expect(text).toContain("• 2 × Nankhatai — ₹500");
    expect(text).not.toContain("Plum cake");
    expect(text).toContain("Total: ₹1,000");
    expect(text).toContain("Pickup: Sat 21 Dec, 5 PM");
    expect(text).toContain("From: B2-102");
    expect(orderTotal(lines)).toBe(100000);
  });
});
