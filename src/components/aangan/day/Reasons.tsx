"use client";

import { useTranslations } from "next-intl";
import { REASONS, type Reason } from "@/lib/attendance/rules";
import { cn } from "@/lib/utils";

/** Sick · Travel · Other, one or none. */
export function Reasons({ value, onPick, disabled, testId, label }: { value: Reason | null; onPick: (r: Reason | null) => void; disabled?: boolean; testId: string; label: string }) {
  const t = useTranslations("attendance");
  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label={label}>
      {REASONS.map((k) => (
        <button
          key={k}
          type="button"
          aria-pressed={value === k}
          disabled={disabled}
          onClick={() => onPick(value === k ? null : k)}
          className={cn(
            "pressable inline-flex min-h-11 items-center justify-center rounded-pill border-[1.5px] px-3.5 text-body font-semibold",
            value === k ? "border-brand bg-brand text-white" : "border-line bg-surface text-ink",
          )}
          data-testid={`${testId}-${k}`}
        >
          {t(`reasons.${k}`)}
        </button>
      ))}
    </div>
  );
}
