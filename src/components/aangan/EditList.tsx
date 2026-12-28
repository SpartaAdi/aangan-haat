import type { ReactNode } from "react";
import { ListRow } from "./ListRow";

export type EditRow = {
  icon: ReactNode;
  label: ReactNode;
  /** What is saved now, in plain words ("2 live · 1 under review", her first lines, "Mon, Wed · 4:30 PM"). */
  value: ReactNode;
  href: string;
  /** Nothing saved yet ("Not added"): shown lighter. */
  empty?: boolean;
  /** Never cut with "…": it holds a time or a number. */
  whole?: boolean;
  testId?: string;
};

/** EditList: what neighbours see now and a way to change each part (Aditya, 4 Dec). R2a: on lines, with a small icon. */
export function EditList({ title, rows, children }: { title: string; rows: EditRow[]; children?: ReactNode }) {
  return (
    <section data-testid="edit-list">
      <h2 className="font-display text-h2 text-ink">{title}</h2>
      <ul className="lines">
        {rows.map((r) => (
          <ListRow key={r.href + (r.testId ?? "")} href={r.href} icon={r.icon} title={r.label} note={r.value} soft={r.empty} whole={r.whole} data-testid={r.testId} />
        ))}
      </ul>
      {children}
    </section>
  );
}
