import { describe, expect, it } from "vitest";
import { safeNext } from "@/lib/auth/flow";
import { orderRoad, orderWay } from "./order-road";

describe("the way back to an open order (A21)", () => {
  it("reads only our own page address with ?order=1", () => {
    expect(orderRoad("/p/v6y94g/annapurna-tiffin?order=1")).toEqual({ code: "v6y94g" });
    expect(orderRoad("/p/v6y94g?order=1")).toEqual({ code: "v6y94g" });
    for (const no of ["/p/v6y94g", "/p/v6y94g?order=2", "/p/v6y94g?order=1&x=1", "/p/v6y94g?trial=1", "//evil.example/p/v6y94g?order=1", "/host?order=1", null, 7]) expect(orderRoad(no)).toBeNull();
  });
  it("goes through sign-in and survives it", () => {
    const way = orderWay("/p/v6y94g/annapurna-tiffin");
    expect(way).toBe("/signin?next=%2Fp%2Fv6y94g%2Fannapurna-tiffin%3Forder%3D1");
    const next = new URL(way, "https://aanganhaat.com").searchParams.get("next");
    expect(safeNext(next)).toBe("/p/v6y94g/annapurna-tiffin?order=1");
    expect(orderRoad(safeNext(next))).toEqual({ code: "v6y94g" });
  });
});
