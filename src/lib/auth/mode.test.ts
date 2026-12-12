import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const redirect = vi.fn((to: string) => {
  throw new Error(`REDIRECT ${to}`);
});
vi.mock("next/navigation", () => ({ redirect: (to: string) => redirect(to) }));
let account: { profile: { last_mode: "host" | "resident" } } | null = null;
vi.mock("@/lib/auth/account", () => ({ loadAccount: async () => account }));
let classPage = true;
vi.mock("@/lib/host/load", () => ({ isClassHostView: async (m: string | undefined) => m === "host" && classPage }));

const { requireHostView, leaveIfHostView } = await import("./mode");

describe("S9b · mode guards (profile.last_mode is the one source)", () => {
  beforeEach(() => {
    redirect.mockClear();
    classPage = true;
  });

  it("host-only screens: resident view goes Home, host view stays, guests are left to the page's own sign-in check", async () => {
    account = { profile: { last_mode: "resident" } };
    await expect(requireHostView()).rejects.toThrow("REDIRECT /");
    account = { profile: { last_mode: "host" } };
    await expect(requireHostView()).resolves.toBeUndefined();
    account = null;
    await expect(requireHostView()).resolves.toBeUndefined();
  });

  it("resident tabs: host view with a class page goes to Today; resident view, no class page, or a guest stay", async () => {
    account = { profile: { last_mode: "host" } };
    await expect(leaveIfHostView()).rejects.toThrow("REDIRECT /host/today");
    classPage = false;
    await expect(leaveIfHostView()).resolves.toBeUndefined();
    account = { profile: { last_mode: "resident" } };
    classPage = true;
    await expect(leaveIfHostView()).resolves.toBeUndefined();
    account = null;
    await expect(leaveIfHostView()).resolves.toBeUndefined();
  });
});
