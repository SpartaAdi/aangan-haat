import { beforeEach, describe, expect, it, vi } from "vitest";
import { adminAlert } from "./texts";

/** S-AUDIT 2a · a report or complaint: one neutral alert per admin phone, at once; a failure never reaches the caller. */
const rpc = vi.fn();
const capture = vi.fn();
const sendDetailed = vi.fn();
let sender: { sendDetailed: typeof sendDetailed } | null = { sendDetailed };
let work: Promise<unknown> = Promise.resolve();

vi.mock("server-only", () => ({}));
vi.mock("next/server", () => ({ after: (fn: () => Promise<void>) => { work = fn(); } }));
vi.mock("@/lib/supabase/admin", () => ({ createSupabaseAdmin: () => ({ rpc }) }));
vi.mock("@/lib/adapters/push/server", () => ({ pushSender: () => sender }));
vi.mock("@/lib/adapters/errors", () => ({ getErrorReporter: () => ({ capture }), ReportLine: Error }));

const target = (profile_id: string, n: number) => ({ profile_id, endpoint: `https://web.push.apple.com/${n}`, p256dh: "k", auth: "a", locale: "hi" });

describe("alert for a report or complaint", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sender = { sendDetailed };
    sendDetailed.mockResolvedValue({ outcome: "ok" });
    rpc.mockImplementation(async (name: string) =>
      name === "system_push_admins" ? { data: ["a1", "a2"], error: null } : name === "system_push_targets" ? { data: [target("a1", 1), target("a1", 2), target("a2", 3)], error: null } : { data: null, error: null },
    );
  });

  it("fixed words: nothing about the page, the person or the reason; opens Admin", () => {
    const p = adminAlert({ title: "Aangan", body: "Something new in Admin. Tap to see." }, "R-12");
    expect(p).toEqual({ title: "Aangan", body: "Something new in Admin. Tap to see.", tag: "admin-R-12", url: "/admin" });
    expect(`${p.title} ${p.body}`).not.toMatch(/report|complain|child|safety|page|R-|\d/i);
  });

  it("one alert to every admin phone, without waiting", async () => {
    const { pushAdminsNow } = await import("./send");
    const began = Date.now();
    pushAdminsNow("R-12");
    await work;
    expect(Date.now() - began).toBeLessThan(2_000);
    expect(rpc.mock.calls.find((c) => c[0] === "system_push_targets")?.[1]).toMatchObject({ p_profiles: ["a1", "a2"] });
    expect(sendDetailed).toHaveBeenCalledTimes(3);
    for (const c of sendDetailed.mock.calls) expect(c[1]).toEqual({ title: "Aangan", body: "Something new in Admin. Tap to see.", tag: "admin-R-12", url: "/admin" });
    expect(capture).not.toHaveBeenCalled();
  });

  it.each([
    ["the database can't answer", () => rpc.mockResolvedValue({ data: null, error: { code: "XX000" } })],
    ["the database throws", () => rpc.mockRejectedValue(new Error("down"))],
    ["the push service throws", () => sendDetailed.mockRejectedValue(new Error("down"))],
  ])("%s: the caller never notices", async (_n, breakIt) => {
    breakIt();
    const { pushAdminsNow } = await import("./send");
    expect(() => pushAdminsNow("G-0004")).not.toThrow();
    await work;
    expect(capture).toHaveBeenCalledTimes(1);
  });

  it("alerts not set up: nothing happens", async () => {
    sender = null;
    const { pushAdminsNow } = await import("./send");
    expect(() => pushAdminsNow("R-1")).not.toThrow();
    expect(rpc).not.toHaveBeenCalled();
  });
});
