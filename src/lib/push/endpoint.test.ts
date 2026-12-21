import { describe, expect, it } from "vitest";
import { isPushEndpoint } from "./config";

describe("S12b F6 · push endpoint allowlist", () => {
  it("accepts the real push services", () => {
    for (const e of [
      "https://web.push.apple.com/QWxhZGRpbjpvcGVuIHNlc2FtZQ",
      "https://fcm.googleapis.com/fcm/send/abc:def",
      "https://updates.push.services.mozilla.com/wpush/v2/gAAAA",
      "https://wns2-par02p.notify.windows.com/w/?token=abc",
    ]) expect(isPushEndpoint(e, "real"), e).toBe(true);
  });

  it("refuses anything a caller could make up", () => {
    for (const e of [
      "https://evil.example/collect",
      "http://fcm.googleapis.com/fcm/send/x",
      "https://fcm.googleapis.com.evil.example/x",
      "https://user:pw@fcm.googleapis.com/x",
      "https://fcm.googleapis.com:8443/x",
      "https://169.254.169.254/latest/meta-data",
      "https://push.example.invalid/fake/1",
      "not a url",
      42,
    ]) expect(isPushEndpoint(e, "real"), String(e)).toBe(false);
  });

  it("dev/CI fake mode also takes the fake adapter's address", () => {
    expect(isPushEndpoint("https://push.example.invalid/fake/1", "fake")).toBe(true);
    expect(isPushEndpoint("https://evil.example/x", "fake")).toBe(false);
  });
});
