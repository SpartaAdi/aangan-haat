import { describe, expect, it } from "vitest";
import { previewPaste, rowsToAdd, type Existing } from "./paste";

const kinds = (text: string, existing: Existing[] = []) => previewPaste(text, existing).rows.map((r) => r.kind);

describe("previewPaste — Aditya's test 2", () => {
  const text = ["+91 98765 00001", "098765-00002", "98765 00003", "Neha 9876500004", "9876500005", "91 9876500006", "5876500007", "98765 00003", ""].join("\n");
  it("6 valid, 1 invalid with a reason, 1 duplicate", () => {
    const p = previewPaste(text, []);
    expect(p.rows.filter((r) => r.kind === "new")).toHaveLength(6);
    expect(p.rows.filter((r) => r.kind === "invalid")).toEqual([{ line: 7, kind: "invalid", text: "5876500007", reason: "not_mobile" }]);
    expect(p.rows.filter((r) => r.kind === "duplicate")).toEqual([{ line: 8, kind: "duplicate", phone: "9876500003", name: null, of: "line", ofLine: 3 }]);
    expect(rowsToAdd(p.rows, new Set())).toHaveLength(6);
  });
});

describe("previewPaste — siblings and known students", () => {
  it("same phone, different name → second child", () => {
    expect(kinds("Neha 9876500001\nRaj 9876500001")).toEqual(["new", "second_child"]);
  });
  it("same phone + same name (any case) → duplicate", () => {
    expect(kinds("Neha 9876500001\nneha 98765 00001")).toEqual(["new", "duplicate"]);
  });
  it("already in this batch → duplicate", () => {
    const ex: Existing[] = [{ studentId: "s1", phone: "9876500001", parentName: "Neha", childName: "Riya", inThisBatch: true }];
    expect(kinds("9876500001", ex)).toEqual(["duplicate"]);
    expect(kinds("Neha 9876500001", ex)).toEqual(["duplicate"]);
    expect(kinds("Raj 9876500001", ex)).toEqual(["second_child"]);
  });
  it("in another batch → known (same student joins this batch)", () => {
    const ex: Existing[] = [{ studentId: "s1", phone: "9876500001", parentName: "Neha", childName: "Riya", inThisBatch: false }];
    const p = previewPaste("9876500001", ex);
    expect(p.rows[0]).toMatchObject({ kind: "known", studentId: "s1", knownAs: "Riya" });
    expect(rowsToAdd(p.rows, new Set())).toEqual([{ phone: "9876500001", student_id: "s1" }]);
  });
  it("unticked rows are not added", () => {
    const p = previewPaste("Neha 9876500001\nRaj 9876500001", []);
    expect(rowsToAdd(p.rows, new Set([2]))).toEqual([{ phone: "9876500001", parent_name: "Neha" }]);
  });
  it("more than 60 numbers → too many", () => {
    const many = Array.from({ length: 61 }, (_, i) => `98765${String(i).padStart(5, "0")}`).join("\n");
    expect(previewPaste(many, []).tooMany).toBe(true);
  });
});
