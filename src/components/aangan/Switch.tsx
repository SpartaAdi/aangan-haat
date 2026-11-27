"use client";

import { cn } from "@/lib/utils";

/** On/off switch (role="switch"). Thumb moves with transform only. 44px tap target. */
export function Switch({ checked, onChange, labelledBy, describedBy, disabled }: { checked: boolean; onChange: (on: boolean) => void; labelledBy: string; describedBy?: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="pressable grid min-h-11 min-w-14 shrink-0 place-items-center disabled:opacity-50"
    >
      <span aria-checked={checked} className={cn("relative block h-7 w-12 rounded-pill transition-colors duration-150", checked ? "bg-brand" : "bg-ink-3/40")}>
        <span className="switch-thumb absolute top-1 left-1 block size-5 rounded-pill bg-white shadow-card" />
      </span>
    </button>
  );
}
