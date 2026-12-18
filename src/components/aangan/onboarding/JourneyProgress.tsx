import { Check } from "lucide-react";
import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";

/**
 * Goal-gradient progress for the journeys (aangan-ui §4): the first segment is already done
 * ("Tulip Violet ✓"), so people start part-way. Fill = transform scaleX (CSS), never width.
 */
export function JourneyProgress({ firstLabel, current, total, label }: { firstLabel: string; current: number; total: number; label: string }) {
  // `total` counts the pre-done first segment, so segments 0..current-1 are filled.
  const done = current;
  return (
    <div className="mt-2">
      <div className="flex items-center gap-2 text-small font-semibold text-success-ink">
        <span className="grid size-5 place-items-center rounded-pill bg-success text-white">
          <Check className="size-3.5" strokeWidth={3} aria-hidden />
        </span>
        <span className="min-w-0 break-words">{firstLabel}</span>
        <span className="ml-auto text-ink-3">{label}</span>
      </div>
      <div className="mt-2 grid gap-1.5" style={{ gridTemplateColumns: `repeat(${total}, minmax(0, 1fr))` }} aria-hidden>
        {Array.from({ length: total }, (_, i) => (
          <div key={i} className="h-1.5 overflow-hidden rounded-pill bg-chip-neutral">
            <div className={cn("progress-fill h-full origin-left rounded-pill bg-marigold")} style={{ "--fill": i < done ? 1 : 0 } as CSSProperties} />
          </div>
        ))}
      </div>
    </div>
  );
}
