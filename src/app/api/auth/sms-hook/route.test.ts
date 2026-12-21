import { beforeEach, describe, expect, it, vi } from "vitest";
import { signWebhook } from "@/lib/auth/webhook";

// S12b F2/F3 · the Send SMS hook keeps a code only when Aangan's server asked for it (bridgePhone's 30-second mark).
const takeExpected = vi.fn();
const stashChallenge = vi.fn();
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/sms-bridge", () => ({ TOKEN_REF: "token", takeExpected, stashChallenge }));

const SECRET = `v1,whsec_${Buffer.from("0123456789abcdef0123456789abcdef").toString("base64")}`;

function hookRequest(payload: object): Request {
  const body = JSON.stringify(payload);
  const ts = Math.floor(Date.now() / 1000);
  return new Request("http://localhost/api/auth/sms-hook", {
    method: "POST",
    body,
    headers: { "webhook-id": "msg_1", "webhook-timestamp": String(ts), "webhook-signature": signWebhook(SECRET, "msg_1", ts, body) },
  });
}

describe("S12b F2/F3 · Send SMS hook", () => {
  beforeEach(() => {
    process.env.SEND_SMS_HOOK_SECRET = SECRET;
    takeExpected.mockReset();
    stashChallenge.mockReset();
  });

  it("refuses a code nobody at Aangan asked for, and keeps nothing", async () => {
    takeExpected.mockResolvedValue(false);
    const { POST } = await import("./route");
    const res = await POST(hookRequest({ sms: { otp: "123456", phone: "+919876543210" } }));
    expect(res.status).toBe(403);
    expect(stashChallenge).not.toHaveBeenCalled();
  });

  it("keeps the code when bridgePhone marked the request", async () => {
    takeExpected.mockResolvedValue(true);
    const { POST } = await import("./route");
    const res = await POST(hookRequest({ sms: { otp: "123456", phone: "+919876543210" } }));
    expect(res.status).toBe(200);
    expect(takeExpected).toHaveBeenCalledWith("919876543210", "sms");
    expect(stashChallenge).toHaveBeenCalledWith("919876543210", "sms", "123456", "token");
  });

  it("still refuses a bad signature before looking at anything", async () => {
    const { POST } = await import("./route");
    const req = new Request("http://localhost/api/auth/sms-hook", { method: "POST", body: "{}", headers: { "webhook-id": "x", "webhook-timestamp": "1", "webhook-signature": "v1,bad" } });
    expect((await POST(req)).status).toBe(401);
    expect(takeExpected).not.toHaveBeenCalled();
  });
});
