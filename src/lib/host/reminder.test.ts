import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServer: vi.fn() }));
const { firstStep, pickReminder } = await import("./reminder");

const full = { tool: "waitlist", target: "b1", batch: "Kathak", n: 12, seats: 12 };
const page = (id: string, type: "class" | "food" | "service", closed_at: string | null = null) => ({ id, type, closed_at });

describe("the regular reminder (R4b)", () => {
  it("no reason, no reminder", () => {
    for (const d of [null, undefined, "x", {}, { tools: [] }, { tools: [], hide: null }, { tools: [{ tool: "attendance" }] }, { hide: "excel" }]) expect(pickReminder(d, "diwali")).toBeNull();
  });
  it("one tool: the first with a reason, before any offer to hide one", () => {
    expect(pickReminder({ tools: [full, { tool: "poster", target: "p" }], hide: "discounts" }, null)).toMatchObject({ tool: "waitlist", hide: false, found: full });
    expect(pickReminder({ tools: [], hide: "discounts" }, null)).toMatchObject({ tool: "discounts", hide: true });
  });
  it("a special menu only with a festival in the list", () => {
    const d = { tools: [{ tool: "special_menu", target: "k" }, { tool: "poster", target: "k" }] };
    expect(pickReminder(d, "diwali")?.tool).toBe("special_menu");
    expect(pickReminder(d, null)?.tool).toBe("poster");
  });
  it("Turn on leads to the tool's first step; with several pages, through the door that chooses the page", () => {
    const one = [page("c", "class")];
    expect(firstStep("waitlist", full, one, "2027-01")).toBe("/host/batches/b1/waitlist");
    expect(firstStep("pause_fee", { tool: "pause_fee", target: "e1" }, one, "2027-01")).toBe("/host/fees/pause?e=e1&m=2027-01");
    expect(firstStep("discounts", { tool: "discounts", target: "e1" }, one, "2027-01")).toBe("/host/students?s=e1");
    expect(firstStep("poster", { tool: "poster", target: "c" }, one, "2027-01")).toBe("/host/poster");
    expect(firstStep("poster", { tool: "poster", target: "c" }, [...one, page("x", "service", "2027-01-01")], "2027-01")).toBe("/host/poster");
    const two = [...one, page("k", "food")];
    expect(firstStep("poster", { tool: "poster", target: "c" }, two, "2027-01")).toBe("/host/go/page/c?to=poster");
    expect(firstStep("tiffin_list", { tool: "tiffin_list", target: "k" }, two, "2027-01")).toBe("/host/food/tiffin");
    expect(firstStep("special_menu", { tool: "special_menu", target: "k2" }, [page("k", "food"), page("k2", "food")], "2027-01")).toBe("/host/go/page/k2?to=menu");
  });
});
