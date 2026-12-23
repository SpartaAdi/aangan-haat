import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServer: vi.fn() }));
const { parseFeatures, toolsOn } = await import("./features");

describe("host tools (S10d + S-IA build)", () => {
  it("reads today's switches and the new groups; a missing group is Off", () => {
    const f = parseFeatures({ discounts: true, fee_types: false, poster: true, nudge: false, tools: { scheduling: true } });
    expect(f.discounts && f.poster && !f.fee_types).toBe(true);
    expect(f.tools).toEqual({ levels_badges: false, families_campaigns: false, scheduling: true, events: false });
  });
  it("no answer: every old tool shows (no one loses one), new groups Off, no nudge", () => {
    const f = parseFeatures(null);
    expect([f.discounts, f.fee_types, f.poster, f.nudge]).toEqual([true, true, true, false]);
    expect(Object.values(f.tools).every((v) => v === false)).toBe(true);
    expect([f.levelsAvailable, f.familiesAvailable, f.eventsAvailable, f.competitionsAvailable]).toEqual([false, false, false, false]);
  });
  it("S13d2: competitions only when the database says so, and never a tool of its own", () => {
    const f = parseFeatures({ tools: { events: true }, available: { events: true, competitions: true } });
    expect([f.competitionsAvailable, toolsOn(f, true)]).toEqual([true, 1]);
    expect(parseFeatures({ tools: {}, available: { events: true } }).competitionsAvailable).toBe(false);
  });
  it("S13b run 2: Families list & campaigns too, on its own", () => {
    const f = parseFeatures({ tools: { families_campaigns: true }, available: { families_campaigns: true } });
    expect([f.familiesAvailable, f.levelsAvailable, toolsOn(f, true), toolsOn(f, false)]).toEqual([true, false, 1, 0]);
    expect(parseFeatures({ tools: {}, available: { levels_badges: true } }).familiesAvailable).toBe(false);
  });
  it("S13b: Levels & badges is available only when the database says so", () => {
    expect(parseFeatures({ tools: {} }).levelsAvailable).toBe(false);
    expect(parseFeatures({ tools: {}, available: { levels_badges: false } }).levelsAvailable).toBe(false);
    const f = parseFeatures({ tools: { levels_badges: true }, available: { levels_badges: true } });
    expect([f.levelsAvailable, toolsOn(f, true), toolsOn(f, false)]).toEqual([true, 1, 0]);
  });
  it("More tools count: class tools only for class hosts; new groups only once live", () => {
    const f = parseFeatures({ discounts: true, fee_types: true, poster: false, tools: { scheduling: true } });
    expect(toolsOn(f, true)).toBe(3); // discounts, fee types, Scheduling (live since S13c)
    expect(toolsOn(f, false)).toBe(0); // Scheduling is for class pages only
    const e = parseFeatures({ tools: { events: true }, available: { events: true } }); // live since S13d1
    expect([e.eventsAvailable, toolsOn(e, true), toolsOn(e, false)]).toEqual([true, 1, 0]);
    expect(parseFeatures({ tools: { events: false }, available: { events: false } }).eventsAvailable).toBe(false);
  });
});
