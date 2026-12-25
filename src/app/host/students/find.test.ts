import { describe, expect, it } from "vitest";
import { findStudents } from "./find";
import type { StudentItem } from "./StudentRow";

const item = (child: string | null, parent: string | null, batch: string, status: "active" | "trial" | "left" = "active", phone = "+919876543210") =>
  ({ row: { enrollment_id: `${child}-${batch}`, status, student: { id: `${child}-${phone}`, child_first_name: child, parent_name: parent, parent_phone: phone } }, batch: { id: batch }, facts: null }) as unknown as StudentItem;
const all = [item("Riya", "Neha Rao", "b1"), item("Kabir", "Asha", "b2", "trial"), item(null, "Dev", "b2", "active", "+919812345678"), item("Zoya", "Neha Khan", "b1", "left")];
const names = (r: { here: StudentItem[]; left: StudentItem[] }) => [r.here, r.left].map((l) => l.map((i) => i.row.student.child_first_name ?? i.row.student.parent_name));

describe("findStudents", () => {
  it("everyone, then one batch; a child who left stands apart", () => {
    expect(names(findStudents(all, null, ""))).toEqual([["Riya", "Kabir", "Dev"], ["Zoya"]]);
    expect(names(findStudents(all, "b2", " "))).toEqual([["Kabir", "Dev"], []]);
  });
  it("moved to another batch: one line in the whole list, both in their own batch", () => {
    const moved = [item("Riya", "Neha Rao", "b1", "left"), item("Riya", "Neha Rao", "b2")];
    expect(findStudents(moved, null, "").left).toEqual([]);
    expect(findStudents(moved, null, "").here).toEqual([moved[1]]);
    expect(findStudents(moved, "b1", "").left).toEqual([moved[0]]);
  });
  it("by the child's name, the parent's name (also of a child who left) and the number", () => {
    expect(names(findStudents(all, null, "ri"))).toEqual([["Riya"], []]);
    expect(names(findStudents(all, null, "NEHA "))).toEqual([["Riya"], ["Zoya"]]);
    expect(names(findStudents(all, null, "98123 45"))).toEqual([["Dev"], []]);
    expect(names(findStudents(all, null, "12"))).toEqual([[], []]);
  });
});
