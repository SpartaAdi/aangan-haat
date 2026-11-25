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

/** Chip — DESIGN.md §3. Tap to select; chips replace dropdowns. 8px radius, ≥44px tall. */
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
        "pressable inline-flex min-h-11 items-center gap-2 rounded-chip border-[1.5px] px-3.5 py-2 text-body font-medium",
        selected ? "border-brand bg-brand-tint text-brand" : "border-line bg-surface text-ink-2",
        className,
      )}
      {...props}
    >
      {multi && (
        <span
          aria-hidden
          className={cn(
            "relative grid size-5 shrink-0 place-items-center rounded-pill border-[1.5px]",
            selected ? "border-brand bg-brand" : "border-ink-3/50 bg-surface",
          )}
        >
          {/* Check pops in: CSS transform/opacity, 160ms ease-out in, ~100ms ease-in out. */}
          <Check className="chip-check size-3.5 text-white" strokeWidth={3} />
        </span>
      )}
      <span className="min-w-0 break-words text-left">{children}</span>
    </button>
  );
}
