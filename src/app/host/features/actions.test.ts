import { beforeEach, describe, expect, it, vi } from "vitest";

const rpc = vi.fn();
const revalidatePath = vi.fn();
vi.mock("next/cache", () => ({ revalidatePath }));
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServer: async () => ({ rpc }) }));
const { answerTool, closePause, openTool, setTool } = await import("./actions");
const ID = "13f11111-0000-4000-8000-000000000001";

describe("extra tools: what a tap saves (R4b)", () => {
  beforeEach(() => {
    rpc.mockReset().mockResolvedValue({ error: null });
    revalidatePath.mockReset();
  });

  it("Turn on switches only its own tool", async () => {
    for (const tool of ["waitlist", "levels_badges", "families_campaigns", "poster"] as const) {
      rpc.mockClear();
      expect(await setTool(tool, true)).toEqual({ ok: true });
      expect(rpc.mock.calls).toEqual([["host_extra_set", { p_tool: tool, p_on: true }]]);
    }
  });
  it("an unknown tool, or no yes or no, is refused: nothing is saved", async () => {
    for (const tool of ["attendance", "scheduling", "", null]) {
      expect(await setTool(tool as never, true)).toEqual({ ok: false });
      expect(await answerTool(tool as never, "never")).toEqual({ ok: false });
      await openTool(tool as never);
    }
    expect(await setTool("poster", "yes" as never)).toEqual({ ok: false });
    expect(await answerTool("poster", "turn_on" as never)).toEqual({ ok: false });
    expect(rpc).not.toHaveBeenCalled();
  });
  it("not saved: says so, and no screen is read again", async () => {
    rpc.mockResolvedValue({ error: { message: "x" } });
    expect(await setTool("poster", true)).toEqual({ ok: false });
    expect(revalidatePath).not.toHaveBeenCalled();
  });
  it("Not now rests the tool, and the class, leave or page it was about in its own old table", async () => {
    await answerTool("families_campaigns", "not_now", { target: ID });
    expect(rpc.mock.calls).toEqual([
      ["tool_offer_dismiss", { p_offer: "families", p_target: ID }],
      ["host_extra_answer", { p_tool: "families_campaigns", p_answer: "not_now", p_regular: false }],
    ]);
    rpc.mockClear();
    await answerTool("waitlist", "not_now", { target: ID });
    expect(rpc.mock.calls[0]).toEqual(["host_offer_dismiss", { p_offer: "waitlist", p_target: ID }]);
    rpc.mockClear();
    // A tool without an old table, a target that isn't an id, "Don't remind me": only the tool's own memory.
    await answerTool("poster", "not_now", { target: ID });
    await answerTool("waitlist", "not_now", { target: "x" });
    await answerTool("waitlist", "never", { target: ID, regular: true });
    expect(rpc.mock.calls.map((c) => c[0])).toEqual(["host_extra_answer", "host_extra_answer", "host_extra_answer"]);
    expect(rpc).toHaveBeenLastCalledWith("host_extra_answer", { p_tool: "waitlist", p_answer: "never", p_regular: true });
  });
  it("Not now on a leave while Pause a fee is On: that leave only", async () => {
    const f = new FormData();
    f.set("target", ID);
    await closePause(f);
    expect(rpc.mock.calls).toEqual([["host_offer_dismiss", { p_offer: "pause", p_target: ID }]]);
  });
});
