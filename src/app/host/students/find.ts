import type { StudentItem } from "./StudentRow";

const plain = (s: string) => s.toLowerCase().normalize("NFKC").trim();

/** R2a · who shows: one batch or all, by the child's or the parent's name or the end of the number. Left ones apart. */
export function findStudents(items: StudentItem[], batch: string | null, asked: string): { here: StudentItem[]; left: StudentItem[] } {
  const q = plain(asked);
  const digits = q.replace(/[\s+-]/g, "");
  const byNumber = /^\d{3,}$/.test(digits);
  const hit = ({ row: { student: s } }: StudentItem) =>
    !q || plain(`${s.child_first_name ?? ""} ${s.parent_name ?? ""}`).includes(q) || (byNumber && s.parent_phone.replace(/\D/g, "").includes(digits));
  const found = items.filter((i) => (!batch || i.batch.id === batch) && hit(i));
  return { here: found.filter((i) => i.row.status !== "left"), left: found.filter((i) => i.row.status === "left") };
}
