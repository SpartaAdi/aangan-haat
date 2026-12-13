import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/server", () => ({ after: (f: () => void) => f() }));

describe("S10c Part G · a refusal is reported by push service host only", () => {
  it("keeps the host, drops the phone's own path", async () => {
    const { pushHost } = await import("./send");
    expect(pushHost("https://web.push.apple.com/QWxhZGRpbjpvcGVuIHNlc2FtZQ")).toBe("web.push.apple.com");
    expect(pushHost("https://fcm.googleapis.com/fcm/send/abc:def")).toBe("fcm.googleapis.com");
    expect(pushHost("not a url")).toBe("unknown");
  });
});
