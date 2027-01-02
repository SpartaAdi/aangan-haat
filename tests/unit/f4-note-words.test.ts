import { describe, expect, it } from "vitest";
import en from "../../messages/en.json";
import hi from "../../messages/hi.json";
import { noteText } from "../../src/lib/fees/pay";

/**
 * F4 (A24) · the payment note. Our Terms say "Mark paid" is the host's own note, not a receipt, so the message she can
 * send a parent is never called one, in English or Hindi.
 */
describe("the payment note", () => {
  const words = (m: typeof en | typeof hi) => [m.fees.note.withChild, m.fees.note.noChild, m.pay.note, ...Object.values(m.pay.noteHow), ...Object.values(m.pay.done)];

  it("is never called a receipt, in English or Hindi", () => {
    for (const w of [...words(en), ...words(hi)]) expect(w).not.toMatch(/receipt|रसीद|रिसीट|रसीद/i);
  });

  it("names the amount, the way and the month in both languages", () => {
    for (const m of [en, hi]) for (const w of [m.fees.note.withChild, m.fees.note.noChild]) for (const part of ["{amount}", "{how}", "{month}"]) expect(w).toContain(part);
    expect(en.fees.note.withChild).toContain("{child}");
    expect(hi.fees.note.withChild).toContain("{child}");
  });

  it("puts the way it was paid where {how} stands, and leaves no gap when the way isn't UPI or cash", () => {
    expect(noteText("Received ₹1,500{how} for Kabir, January.", "in cash")).toBe("Received ₹1,500 in cash for Kabir, January.");
    expect(noteText("Received ₹1,500{how} for Kabir, January.", "")).toBe("Received ₹1,500 for Kabir, January.");
  });
});
