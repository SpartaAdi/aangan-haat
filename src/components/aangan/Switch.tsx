"use client";

import { cn } from "@/lib/utils";

/** On/off switch (role="switch"). Thumb moves with transform only. 44px tap target. */
export function Switch({ checked, onChange, labelledBy, describedBy, disabled, testId }: { checked: boolean; onChange: (on: boolean) => void; labelledBy: string; describedBy?: string; disabled?: boolean; testId?: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      disabled={disabled}
      data-testid={testId}
      onClick={() => onChange(!checked)}
      className="pressable grid min-h-11 min-w-14 shrink-0 place-items-center disabled:opacity-50"
    >
      {/* Grey track with a brand layer that fades in: opacity only, never a colour transition (S7b audit). */}
      <span aria-hidden className="relative block h-7 w-12 rounded-pill bg-ink-3/40">
        <span className={cn("absolute inset-0 rounded-pill bg-brand transition-opacity duration-150 ease-out motion-reduce:transition-none", checked ? "opacity-100" : "opacity-0")} />
        <span className="switch-thumb absolute top-1 left-1 block size-5 rounded-pill bg-white shadow-card" />
      </span>
    </button>
  );
}
