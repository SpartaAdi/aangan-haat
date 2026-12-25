import { describe, expect, it } from "vitest";
import type { FoodOrder } from "./load";
import { byPickup, pickupMinutes, regulars, toMake, type OrderBefore } from "./pickup";

const order = (id: string, pickup_note: string | null, lines: [string, number][]): FoodOrder => ({
  id, name: id, tower: "B2", flat: null, pickup_on: "2026-12-25", pickup_note, status: "open", paid_method: null, paid_at: null, total: 1,
  lines: lines.map(([name, qty]) => ({ name, qty, price: 1 })),
});

describe("when an order is picked up", () => {
  it.each([
    ["5 PM", 1020], ["5:30pm", 1050], ["Sat 5 PM", 1020], ["10 am", 600], ["12 PM", 720], ["12 am", 0], ["17:00", 1020], ["5", 1020], ["11", 660],
    ["शाम 5 बजे", 1020], ["शाम ५ बजे", 1020], ["सुबह 8 बजे", 480], ["रात 8 बजे", 1200], ["after school", null], ["", null], [null, null], ["flat 902", null],
  ])("%s → %s", (note, at) => expect(pickupMinutes(note)).toBe(at));

  it("puts the same time together, the earliest first, no time last, and adds up what to make", () => {
    const g = byPickup([order("a", "7 PM", [["Dal", 2]]), order("b", null, [["Dal", 1]]), order("c", "1 pm", [["Dal", 1], ["Cake", 1]]), order("d", "1 PM", [["Dal", 3]])]);
    expect(g.map((x) => [x.time, x.orders.map((o) => o.id)])).toEqual([["1 pm", ["c", "d"]], ["7 PM", ["a"]], [null, ["b"]]]);
    expect(g[0]!.make).toEqual([{ name: "Dal", qty: 4 }, { name: "Cake", qty: 1 }]);
    expect(toMake([])).toEqual([]);
  });
});

describe("regular customers", () => {
  const b = (id: string, name: string, tower: string, item: string | null, qty = 1): OrderBefore => ({
    id, customer_name: name, customer_flat: null, pickup_note: "1 PM", tower: { code: tower }, lines: [{ menu_item_id: item, item_name: "Dal", qty }],
  });
  it("is somebody who ordered twice, as last time (newest first in)", () => {
    const r = regulars([b("5", "Kapil", "B2", "m1", 2), b("4", "Asha", "A1", "m1"), b("3", "kapil ", "B2", "m1", 9), b("2", "Kapil", "A6", "m1")], new Set(["m1"]));
    expect(r.map((x) => [x.id, x.name, x.qty])).toEqual([["5", "Kapil", { m1: 2 }]]);
    expect(r[0]!.what).toBe("2 × Dal");
  });
  it("leaves out what is off the menu for good, and goes back to the order that still works", () => {
    expect(regulars([b("2", "Asha", "A1", "gone"), b("1", "Asha", "A1", null)], new Set(["m1"]))).toEqual([]);
    expect(regulars([b("2", "Asha", "A1", "gone"), b("1", "Asha", "A1", "m1")], new Set(["m1"]))[0]!.id).toBe("1");
  });
});
