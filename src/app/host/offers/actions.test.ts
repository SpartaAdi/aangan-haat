import { beforeEach, describe, expect, it, vi } from "vitest";

const rpc = vi.fn();
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`to ${to}`);
  },
}));
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServer: async () => ({ rpc }) }));
const { dismissOffer, turnOnTool } = await import("./actions");

const form = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};
const ID = "13f11111-0000-4000-8000-000000000001";

describe("offers (S13b run 2)", () => {
  beforeEach(() => rpc.mockReset().mockResolvedValue({ error: null }));

  it("Turn on switches on only its own tool, then opens it", async () => {
    for (const [tool, next] of [["scheduling", `/host/batches/${ID}/waitlist`], ["levels_badges", `/host/batches/${ID}/levels`], ["families_campaigns", "/host/families"]] as const) {
      rpc.mockClear();
      await expect(turnOnTool(form({ tool, next, back: "/host/message" }))).rejects.toThrow(`to ${next}`);
      expect(rpc.mock.calls).toEqual([["host_tool_set", { p_tool: tool, p_on: true }]]);
    }
  });
  it("an unknown tool is refused: nothing is switched on", async () => {
    for (const tool of ["events", "", "poster"]) await expect(turnOnTool(form({ tool, next: "/host/families", back: "/host/message" }))).rejects.toThrow("to /host/message");
    expect(rpc).not.toHaveBeenCalled();
  });
  it("Not now goes to the right table, and back to an offer's own screen only", async () => {
    await expect(dismissOffer(form({ offer: "families", target: ID, back: "/host/message" }))).rejects.toThrow("to /host/message");
    expect(rpc).toHaveBeenLastCalledWith("tool_offer_dismiss", { p_offer: "families", p_target: ID });
    await expect(dismissOffer(form({ offer: "waitlist", target: ID, back: "https://example.com" }))).rejects.toThrow("to /host/today");
    expect(rpc).toHaveBeenLastCalledWith("host_offer_dismiss", { p_offer: "waitlist", p_target: ID });
  });
});
