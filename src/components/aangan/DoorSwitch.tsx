import Link from "next/link";
import { cn } from "@/lib/utils";

export type Door = { href: string; label: string; on: boolean; testId?: string };

/**
 * R2a · two or more screens side by side, one always on: Students | Orders, Class fees | Food payments. The look of
 * Segmented, but plain links: it works before any script has loaded and costs no script. Fewer than two: nothing.
 */
export function DoorSwitch({ label, doors }: { label: string; doors: Door[] }) {
  if (doors.length < 2) return null;
  return (
    <nav aria-label={label} className={cn("grid gap-1 rounded-card bg-brand-tint p-1", doors.length === 3 ? "grid-cols-3" : "grid-cols-2")} data-testid="door-switch">
      {doors.map((d) => (
        <Link
          key={d.href + d.label}
          href={d.href}
          prefetch={false}
          aria-current={d.on ? "page" : undefined}
          data-testid={d.testId}
          className={cn("pressable flex min-h-12 min-w-0 items-center justify-center rounded-chip px-2 py-1 text-center text-body font-bold break-words", d.on ? "bg-surface text-ink shadow-lead" : "text-ink-2")}
        >
          <span className="min-w-0 break-words">{d.label}</span>
        </Link>
      ))}
    </nav>
  );
}
