import { describe, expect, it } from "vitest";
import { cleanFssai, orderMessage, orderTotal, rupees, splitFlat, toPaise } from "./rules";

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
