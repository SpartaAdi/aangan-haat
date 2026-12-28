import { beforeEach, describe, expect, it, vi } from "vitest";

const rpc = vi.fn();
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServer: async () => ({ rpc }) }));
const { FALLBACK, parseFeatures, toolReason, usedTool } = await import("./features");
const { CLASS_TOOLS, FOOD_TOOLS, GATED_TOOLS, TOOLS, toolsFor } = await import("./tools");

const off = { on: false, new: false, ask: false };
const all = Object.fromEntries([...CLASS_TOOLS, ...FOOD_TOOLS, "poster"].map((k) => [k, off]));

describe("extra tools (R4b)", () => {
  beforeEach(() => rpc.mockReset().mockResolvedValue({ data: null, error: null }));

  it("reads on, new and ask; New only while On, a question only while Off", () => {
    const f = parseFeatures({ ...all, waitlist: { on: true, new: true, ask: true }, poster: { on: false, new: true, ask: true } });
    expect(f.tools.waitlist).toEqual({ on: true, fresh: true, ask: false });
    expect(f.tools.poster).toEqual({ on: false, fresh: false, ask: true });
    expect([f.on.waitlist, f.on.poster, f.on.discounts]).toEqual([true, false, false]);
  });

  it("no answer: every tool without an admin switch is there (nobody loses one), nothing is new and nothing asks", () => {
    for (const f of [parseFeatures(null), parseFeatures("x"), FALLBACK]) {
      expect(TOOLS.filter((k) => f.on[k])).toEqual([...CLASS_TOOLS, ...FOOD_TOOLS, "poster"]);
      expect(Object.values(f.tools).some((s) => s.fresh || s.ask)).toBe(false);
      expect(GATED_TOOLS.some((k) => f.has[k] || k in f.tools)).toBe(false);
      expect(f.competitions).toBe(false);
    }
  });

  it("a tool the database doesn't name isn't in what a screen gets, not even as Off", () => {
    const f = parseFeatures({ ...all, levels_badges: { on: true } });
    expect(f.has).toMatchObject({ levels_badges: true, families_campaigns: false, events: false });
    expect(Object.keys(f.tools)).not.toContain("events");
    expect(parseFeatures({ ...all, something_else: { on: true } }).tools).not.toHaveProperty("something_else");
  });

  it("S13d2: competitions only when the database says so, and never a tool of its own", () => {
    expect(parseFeatures({ ...all, competitions: { on: true } }).competitions).toBe(true);
    expect(parseFeatures(all).competitions).toBe(false);
    expect(TOOLS).not.toContain("competitions");
  });

  it("the list fits the host's pages: class, food, service, made at home, events; nobody without a page", () => {
    const { tools } = parseFeatures({ ...all, levels_badges: off });
    expect(toolsFor(["class"], tools)).toEqual([...CLASS_TOOLS, "levels_badges", "poster"]);
    expect(toolsFor(["food"], tools)).toEqual([...FOOD_TOOLS, "poster"]);
    for (const t of ["service", "made", "event"] as const) expect(toolsFor([t], tools)).toEqual(["poster"]);
    expect(toolsFor(["food", "class"], tools)).toEqual([...CLASS_TOOLS, "levels_badges", ...FOOD_TOOLS, "poster"]);
    expect(toolsFor([], tools)).toEqual([]);
  });

  it("the moment of need is asked only when the tool may ask; an error is silence", async () => {
    const f = parseFeatures({ ...all, poster: { on: false, new: false, ask: true } });
    expect(await toolReason(f, "waitlist", "x")).toBeNull();
    expect(rpc).not.toHaveBeenCalled();
    rpc.mockResolvedValueOnce({ data: { target: "p", n: 3 }, error: null });
    expect(await toolReason(f, "poster", "p")).toEqual({ target: "p", n: 3 });
    expect(rpc).toHaveBeenLastCalledWith("host_extra_offer", { p_tool: "poster", p_target: "p" });
    rpc.mockResolvedValueOnce({ data: null, error: { message: "gone" } });
    expect(await toolReason(f, "poster")).toBeNull();
    rpc.mockRejectedValueOnce(new Error("offline"));
    expect(await toolReason(f, "poster")).toBeNull();
    rpc.mockRejectedValueOnce(new Error("offline"));
    await expect(usedTool("poster")).resolves.toBeUndefined();
  });
});
