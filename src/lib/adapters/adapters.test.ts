import { describe, expect, it } from "vitest";
import {
  FAKE_CODE,
  FakeAnalyticsAdapter,
  FakeAuthAdapter,
  FakeErrorReporter,
  FakeMessagingAdapter,
  FakePushAdapter,
  FakeStorageAdapter,
  sanitizePath,
  sanitizeProps,
  scrubString,
} from "./index";

describe("privacy scrubber — no child data, contacts or flats leave the phone", () => {
  it("drops child, flat, phone, name and free-text keys", () => {
    expect(
      sanitizeProps({
        category: "dance",
        child_first_name: "Aarav",
        childName: "Aarav",
        kidAgeBand: "5–7",
        age_band: "5–7",
        flat_no: "B2-102",
        phone: "9876543210",
        full_name: "Priya",
        note: "anything",
        count: 3,
        ok: true,
      }),
    ).toEqual({ category: "dance", count: 3, ok: true });
  });
  it("drops nested objects", () => {
    expect(sanitizeProps({ meta: { a: 1 }, list: [1] })).toEqual({});
  });
  it("scrubs phones, emails and flat numbers inside strings", () => {
    expect(scrubString("Call +91 98765 43210 or priya@example.com at B2-102")).toBe("Call [PHONE] or [EMAIL] at [FLAT]");
  });
  it("strips query strings and ids from paths", () => {
    expect(sanitizePath("/listing/8f14e45f-ceea-467a-9575-0a1b2c3d4e5f?ref=wa")).toBe("/listing/:id");
  });
});

describe("fakes", () => {
  it("auth accepts only the fake code", async () => {
    const auth = new FakeAuthAdapter();
    await auth.sendPhoneCode("+919876543210");
    expect(await auth.verifyPhoneCode("+919876543210", "000000")).toEqual({ ok: false, reason: "wrong_code" });
    const ok = await auth.verifyPhoneCode("+919876543210", FAKE_CODE);
    expect(ok.ok).toBe(true);
    expect(await auth.getSession()).not.toBeNull();
    await auth.signOut();
    expect(await auth.getSession()).toBeNull();
  });
  it("analytics fake records sanitised events", () => {
    const a = new FakeAnalyticsAdapter();
    a.track("trial_booked", { category: "dance", child_first_name: "Aarav" });
    expect(a.events).toEqual([{ event: "trial_booked", props: { category: "dance" } }]);
  });
  it("error fake scrubs the message", () => {
    const e = new FakeErrorReporter();
    e.capture(new Error("failed for 9876543210"), { flat: "B2-102", step: "otp" });
    expect(e.captured[0]).toEqual({ message: "failed for [PHONE]", context: { step: "otp" } });
  });
  it("messaging builds WhatsApp links", () => {
    const m = new FakeMessagingAdapter();
    expect(m.whatsappLink("Hi", "9876543210")).toBe("https://wa.me/919876543210?text=Hi");
  });
  it("storage and push fakes round-trip", async () => {
    const s = new FakeStorageAdapter();
    await s.upload("space-photos", "a.jpg", new Blob(["x"]));
    expect(s.files.size).toBe(1);
    await s.remove("space-photos", "a.jpg");
    expect(s.files.size).toBe(0);
    const p = new FakePushAdapter();
    await p.subscribe();
    expect(p.subscribed).toBe(true);
  });
});
