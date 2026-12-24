import { beforeEach, describe, expect, it, vi } from "vitest";

// S12b F8 · adminOpenFile writes audit_log before it makes a link; no audit row → no link.
const rpc = vi.fn();
const signedReadUrl = vi.fn();
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/admin/session", () => ({ loadAdminGate: async () => ({ gate: "ok" }) }));
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServer: async () => ({ rpc }) }));
vi.mock("@/lib/adapters/storage/supabase", () => ({
  SupabaseStorageAdapter: class {
    signedReadUrl = signedReadUrl;
  },
}));

const ID = "11111111-2222-4333-8444-555555555555";
const row = { request_id: ID, file_path: "verification/x.jpg" };

describe("S12b F8 · adminOpenFile", () => {
  beforeEach(() => {
    rpc.mockReset();
    signedReadUrl.mockReset().mockResolvedValue({ ok: true, url: "https://example.invalid/signed" });
  });

  it("logs first, then returns the link", async () => {
    rpc.mockImplementation(async (fn: string) => (fn === "admin_verification_list" ? { data: [row], error: null } : { data: null, error: null }));
    const { adminOpenFile } = await import("./actions");
    expect(await adminOpenFile(ID, "check_flat")).toEqual({ ok: true, url: "https://example.invalid/signed" });
    expect(rpc.mock.calls.map((c) => c[0])).toEqual(["admin_verification_list", "admin_file_opened"]);
    expect(rpc.mock.calls[1]?.[1]).toEqual({ p_request: ID, p_reason: "check_flat" }); // S-AUDIT 2a: with the reason
  });

  it("makes no link when the audit row can't be written", async () => {
    rpc.mockImplementation(async (fn: string) => (fn === "admin_verification_list" ? { data: [row], error: null } : { data: null, error: { code: "42501" } }));
    const { adminOpenFile } = await import("./actions");
    expect(await adminOpenFile(ID, "check_flat")).toEqual({ ok: false, problem: "failed" });
    expect(signedReadUrl).not.toHaveBeenCalled();
  });
});
