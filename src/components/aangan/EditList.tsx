import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";

export type EditRow = {
  label: string;
  /** What is saved now, in plain words ("2 live · 1 under review", her first lines, "Mon, Wed · 4:30 PM"). */
  value: string;
  href: string;
  /** Nothing saved yet ("Not added"): shown lighter. */
  empty?: boolean;
  testId?: string;
};

/**
 * EditList — Your page once it is live (Aditya, 4 Dec): no ticks or progress, just what neighbours see
 * now and a way to change each part. The draft keeps the ProgressSteps checklist.
 */
export function EditList({ title, rows }: { title: string; rows: EditRow[] }) {
  return (
    <section className="space-y-2" data-testid="edit-list">
      <h2 className="font-display text-h2 text-ink">{title}</h2>
      <ul className="divide-y divide-line rounded-card bg-surface shadow-card">
        {rows.map((r) => (
          <li key={r.href}>
            <Link href={r.href} prefetch={false} className="pressable flex min-h-14 items-center gap-3 px-4 py-3" data-testid={r.testId}>
              <span className="min-w-0 flex-1">
                <span className="block break-words text-body-strong text-ink">{r.label}</span>
                <span className={cn("mt-0.5 line-clamp-2 break-words text-small", r.empty ? "text-ink-3" : "text-ink-2")}>{r.value}</span>
              </span>
              <ChevronRight className="size-5 shrink-0 text-ink-3" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
