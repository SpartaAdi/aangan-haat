import { describe, expect, it } from "vitest";
import { payAnswer, payAsked } from "./pay";

const id = "b2b0d000-0000-0000-0000-000000000001";

describe("payAsked", () => {
  it("lets through what a pay button sends", () => {
    for (const how of ["upi", "cash", "other"]) for (const kind of ["fee", "food", "tiffin", "catalog"]) expect(payAsked(kind, id, how)).toBe(true);
    expect(payAsked("fee", id, "waived")).toBe(true);
  });
  it("refuses anything else before it reaches the database", () => {
    expect(payAsked("food", id, "waived")).toBe(false);
    expect(payAsked("fee", id, "card")).toBe(false);
    expect(payAsked("fee", id, null)).toBe(false);
    expect(payAsked("rent", id, "upi")).toBe(false);
    expect(payAsked("fee", "1 or 1=1", "upi")).toBe(false);
    expect(payAsked("fee", { id }, "upi")).toBe(false);
  });
});

describe("payAnswer", () => {
  it("done, and done already", () => {
    expect(payAnswer({ ok: true })).toEqual({ ok: true });
    expect(payAnswer({ ok: true, again: true })).toEqual({ ok: true, again: true });
  });
  it("says what stands instead", () => {
    expect(payAnswer({ ok: false, problem: "settled", how: "cash" })).toEqual({ ok: false, problem: "settled", how: "cash" });
    expect(payAnswer({ ok: false, problem: "amount", amount: 1350 })).toEqual({ ok: false, problem: "amount", amount: 1350 });
    expect(payAnswer({ ok: false, problem: "gone" })).toEqual({ ok: false, problem: "gone" });
  });
  it("an answer it doesn't know is never a yes", () => {
    for (const x of [null, undefined, {}, "ok", { ok: false }, { ok: false, problem: "settled", how: "?" }, { ok: false, problem: "amount" }]) expect(payAnswer(x)).toEqual({ ok: false, problem: "failed" });
  });
});
