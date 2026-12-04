/**
 * Paste-a-list preview (S5, Aditya 3 Dec): every line is one of
 *  - new:          a new student row
 *  - second_child: same phone as an earlier line with a different name, or already in this batch under another
 *                  parent name → "Same parent — second child?" (added, can be unticked)
 *  - known:        already one of your students in another batch → added to this batch too (same row)
 *  - duplicate:    same phone + same name (or both blank) as an earlier line, or already in this batch → not added
 *  - invalid:      with the reason
 * Pure, unit-tested.
 */
import { parseLine, type LineReason } from "./phone";

export const PASTE_MAX = 60;

export type Existing = { studentId: string; phone: string; parentName: string | null; childName: string | null; inThisBatch: boolean };

export type PreviewRow =
  | { line: number; kind: "new"; phone: string; name: string | null }
  | { line: number; kind: "second_child"; phone: string; name: string | null; sameAs: string | null }
  | { line: number; kind: "known"; phone: string; name: string | null; studentId: string; knownAs: string | null }
  | { line: number; kind: "duplicate"; phone: string; name: string | null; of: "line" | "batch"; ofLine?: number }
  | { line: number; kind: "invalid"; text: string; reason: LineReason };

export type Preview = { rows: PreviewRow[]; tooMany: boolean };

const key = (n: string | null | undefined) => (n ?? "").trim().toLowerCase().replace(/\s+/g, " ");

export function previewPaste(text: string, existing: Existing[]): Preview {
  const rows: PreviewRow[] = [];
  const seen: { line: number; phone: string; name: string | null }[] = [];
  const lines = text.split(/\r?\n/);
  let valid = 0;
  lines.forEach((raw, i) => {
    const line = i + 1;
    const p = parseLine(raw);
    if (p.kind === "blank") return;
    if (p.kind === "invalid") {
      rows.push({ line, kind: "invalid", text: raw.trim().slice(0, 80), reason: p.reason });
      return;
    }
    valid += 1;
    const { phone, name } = p;
    const earlier = seen.filter((s) => s.phone === phone);
    seen.push({ line, phone, name });
    const sameEarlier = earlier.find((s) => key(s.name) === key(name));
    if (sameEarlier) return rows.push({ line, kind: "duplicate", phone, name, of: "line", ofLine: sameEarlier.line });
    const inBatch = existing.filter((e) => e.phone === phone && e.inThisBatch);
    if (inBatch.some((e) => !name || !e.parentName || key(e.parentName) === key(name))) {
      return rows.push({ line, kind: "duplicate", phone, name, of: "batch" });
    }
    if (earlier.length) return rows.push({ line, kind: "second_child", phone, name, sameAs: earlier[0]!.name });
    if (inBatch.length) return rows.push({ line, kind: "second_child", phone, name, sameAs: inBatch[0]!.parentName });
    const other = existing.find((e) => e.phone === phone && !e.inThisBatch);
    if (other) return rows.push({ line, kind: "known", phone, name, studentId: other.studentId, knownAs: other.childName ?? other.parentName });
    rows.push({ line, kind: "new", phone, name });
  });
  return { rows, tooMany: valid > PASTE_MAX };
}

export type AddRow = { phone: string; parent_name?: string; child_first_name?: string; age_band?: string; student_id?: string };

/** What goes to roster_add: new + ticked second children + ticked known students. */
export function rowsToAdd(rows: PreviewRow[], skip: ReadonlySet<number>): AddRow[] {
  const out: AddRow[] = [];
  for (const r of rows) {
    if (skip.has(r.line)) continue;
    if (r.kind === "new" || r.kind === "second_child") out.push(r.name ? { phone: r.phone, parent_name: r.name } : { phone: r.phone });
    else if (r.kind === "known") out.push({ phone: r.phone, student_id: r.studentId });
  }
  return out;
}
