import { beforeEach, describe, expect, it, vi } from "vitest";

const answer = vi.hoisted(() => ({ now: { data: [] as unknown[] | null, error: null as unknown } }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServer: async () => ({ from: () => ({ select: () => ({ limit: async () => answer.now }) }) }),
}));

import { neverAgreed } from "./never-agreed";

describe("neverAgreed: may Cancel delete the half-made account?", () => {
  beforeEach(() => void (answer.now = { data: [], error: null }));
  it("yes, when the list was read and is empty", async () => expect(await neverAgreed()).toBe(true));
  it("no, when there is a choice", async () => {
    answer.now = { data: [{ purpose: "terms" }], error: null };
    expect(await neverAgreed()).toBe(false);
  });
  it("no, when the list could not be read", async () => {
    answer.now = { data: null, error: { code: "57014", message: "canceling statement due to statement timeout" } };
    expect(await neverAgreed()).toBe(false);
    answer.now = { data: [], error: { message: "fetch failed" } };
    expect(await neverAgreed()).toBe(false);
  });
});
