"use client";

import { Check } from "lucide-react";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

type ChipProps = Omit<ComponentProps<"button">, "onChange"> & {
  selected: boolean;
  onSelectedChange?: (selected: boolean) => void;
  /** Multi-select chips show a check circle so people know they can pick more than one. */
  multi?: boolean;
};

/** Chip — DESIGN.md §3. Tap to select; chips replace dropdowns. a pill, ≥46px tall; chosen = solid violet. */
export function Chip({ selected, onSelectedChange, multi = false, className, children, onClick, ...props }: ChipProps) {
  return (
    <button
      type="button"
      data-slot="chip"
      aria-pressed={selected}
      data-selected={selected || undefined}
      onClick={(e) => {
        onClick?.(e);
        onSelectedChange?.(!selected);
      }}
      className={cn(
        "pressable inline-flex min-h-11.5 items-center gap-2 rounded-pill border-[1.5px] px-4 py-1.5 text-body font-semibold",
        selected ? "border-brand bg-brand text-white" : "border-line bg-surface text-ink",
        className,
      )}
      {...props}
    >
      {multi && (
        <span
          aria-hidden
          className={cn(
            "relative grid size-5 shrink-0 place-items-center rounded-pill border-[1.5px]",
            selected ? "border-white bg-white" : "border-field bg-surface",
          )}
        >
          {/* Check pops in: CSS transform/opacity, 160ms in, 100ms out. */}
          <Check className="chip-check size-3.5 text-brand" strokeWidth={3} />
        </span>
      )}
      <span className="min-w-0 break-words text-left">{children}</span>
    </button>
  );
}
