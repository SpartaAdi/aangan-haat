import { describe, expect, it } from "vitest";
import { checkPicked, fitWithin, flatNo, MAX_PDF_BYTES, residentView } from "./rules";

describe("flat verification rules", () => {
  it("builds flat numbers in the society format", () => {
    expect(flatNo("b2", " 102 ")).toBe("B2-102");
    expect(flatNo("A6", "1204")).toBe("A6-1204");
    expect(flatNo("A7", "102")).toBeNull();
    expect(flatNo("B2", "1")).toBeNull();
    expect(flatNo("B2", "12a")).toBeNull();
  });
  it("shrinks to 1600 px on the long edge, never upscales", () => {
    expect(fitWithin(4032, 3024)).toEqual({ width: 1600, height: 1200 });
    expect(fitWithin(3024, 4032)).toEqual({ width: 1200, height: 1600 });
    expect(fitWithin(800, 600)).toEqual({ width: 800, height: 600 });
  });
  it("accepts photos and PDFs ≤ 5 MB", () => {
    expect(checkPicked({ type: "image/heic", size: 9e6, name: "IMG.HEIC" })).toEqual({ ok: true, kind: "image" });
    expect(checkPicked({ type: "application/pdf", size: MAX_PDF_BYTES, name: "bill.pdf" })).toEqual({ ok: true, kind: "pdf" });
    expect(checkPicked({ type: "application/pdf", size: MAX_PDF_BYTES + 1, name: "bill.pdf" })).toEqual({ ok: false, problem: "too_big" });
    expect(checkPicked({ type: "text/plain", size: 10, name: "a.txt" })).toEqual({ ok: false, problem: "type" });
  });
  it("maps database rows to what the resident sees", () => {
    const none = { flat_status: "unverified" as const, flat_no: null };
    expect(residentView(none, null)).toEqual({ state: "none" });
    expect(residentView({ flat_status: "verified", flat_no: "B2-102" }, null)).toEqual({ state: "confirmed", flatNo: "B2-102" });
    const row = { flat_no: "B2-102", reason: null, reason_note: null, submitted_at: "2026-11-30T10:00:00Z" };
    expect(residentView(none, { ...row, status: "pending" })).toMatchObject({ state: "review" });
    expect(residentView(none, { ...row, status: "rejected", reason: "other", reason_note: "Page 1 please" })).toEqual({ state: "rejected", reason: "other", note: "Page 1 please", tower: "B2" });
    expect(residentView(none, { ...row, status: "expired" })).toEqual({ state: "expired", tower: "B2" });
    expect(residentView(none, { ...row, status: "abandoned" })).toEqual({ state: "none" });
  });
});
