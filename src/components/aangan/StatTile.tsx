import { cn } from "@/lib/utils";

type Tone = "default" | "success" | "warn";
const toneClass: Record<Tone, string> = { default: "text-ink", success: "text-success", warn: "text-warn" };

/**
 * StatTile — value big, label small (value > label). The value must be computed from data:
 * this component never invents a number (CLAUDE.md rule 6).
 */
export function StatTile({ value, label, tone = "default", className }: { value: string; label: string; tone?: Tone; className?: string }) {
  return (
    <div className={cn("min-w-0 rounded-card bg-surface p-4 shadow-card", className)}>
      {/* Never wrap a number ("₹15,72, / 500" misreads, S7b audit): callers give the tile room instead. */}
      <p className={cn("font-display text-display leading-none tabular-nums whitespace-nowrap", toneClass[tone])}>{value}</p>
      <p className="mt-1.5 text-small text-ink-2">{label}</p>
    </div>
  );
}
