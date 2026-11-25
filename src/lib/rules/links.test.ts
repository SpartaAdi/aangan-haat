import { describe, expect, it } from "vitest";
import { isValidVpa, normalizeIndianMobile, upiLink, waLink } from "./links";

describe("normalizeIndianMobile", () => {
  it.each([
    ["9876543210", "919876543210"],
    ["+91 98765 43210", "919876543210"],
    ["09876543210", "919876543210"],
    ["91-98765-43210", "919876543210"],
  ])("%s → %s", (input, out) => expect(normalizeIndianMobile(input)).toBe(out));

  it.each(["12345", "5876543210", "", "+1 415 555 0100"])("rejects %s", (input) =>
    expect(normalizeIndianMobile(input)).toBeNull(),
  );
});

describe("waLink", () => {
  it("pre-fills the message for a number", () => {
    expect(waLink("98765 43210", "Hi Priya, class at 4:30?")).toBe(
      "https://wa.me/919876543210?text=Hi%20Priya%2C%20class%20at%204%3A30%3F",
    );
  });
  it("lets the user pick the chat when there's no number", () => {
    expect(waLink(null, "नमस्ते")).toBe(`https://wa.me/?text=${encodeURIComponent("नमस्ते")}`);
  });
  it("throws on a bad number rather than opening the wrong chat", () => {
    expect(() => waLink("123", "x")).toThrow();
  });
});

describe("upiLink", () => {
  it("builds an NPCI deep link to the host's own UPI ID", () => {
    expect(upiLink({ vpa: "priya@okicici", name: "Priya S", amount: 1500, note: "Kathak Dec" })).toBe(
      "upi://pay?pa=priya%40okicici&pn=Priya%20S&am=1500.00&cu=INR&tn=Kathak%20Dec",
    );
  });
  it("omits the amount when not given", () => {
    expect(upiLink({ vpa: "a.b@ybl", name: "A" })).toBe("upi://pay?pa=a.b%40ybl&pn=A&cu=INR");
  });
  it("rejects zero/negative amounts and bad UPI IDs", () => {
    expect(() => upiLink({ vpa: "priya@okicici", name: "P", amount: 0 })).toThrow();
    expect(() => upiLink({ vpa: "not-a-vpa", name: "P", amount: 10 })).toThrow();
  });
  it("trims the note to 50 characters", () => {
    const link = upiLink({ vpa: "pp@upi", name: "P", note: "x".repeat(80) });
    expect(link.endsWith(`tn=${"x".repeat(50)}`)).toBe(true);
  });
  it("validates VPAs", () => {
    expect(isValidVpa("priya.s-1@okhdfcbank")).toBe(true);
    expect(isValidVpa("@okicici")).toBe(false);
  });
});
