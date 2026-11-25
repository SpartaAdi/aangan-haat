"use client";

import { useId, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

type OTPInputProps = {
  value: string;
  onChange: (value: string) => void;
  /** Called once all 6 digits are in (typed, pasted or auto-filled from the SMS). */
  onComplete?: (code: string) => void;
  length?: number;
  invalid?: boolean;
  disabled?: boolean;
  /** Overrides the default "We sent it by SMS…" line (e.g. for email codes). */
  hint?: string;
  autoFocus?: boolean;
};

/**
 * OTPInput — 6 boxes on screen, ONE real input underneath with autocomplete="one-time-code",
 * so Android and iPhone can fill the code straight from the SMS, and paste works.
 */
export function OTPInput({ value, onChange, onComplete, length = 6, invalid = false, disabled = false, hint, autoFocus = false }: OTPInputProps) {
  const t = useTranslations("otp");
  const id = useId();
  const ref = useRef<HTMLInputElement>(null);
  const [focused, setFocused] = useState(false);
  const digits = value.slice(0, length).split("");

  return (
    <div>
      <label htmlFor={id} className="block text-body font-semibold text-ink">
        {t("label")}
      </label>
      <div className="relative mt-2">
        <input
          ref={ref}
          id={id}
          value={value}
          disabled={disabled}
          autoFocus={autoFocus}
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]*"
          maxLength={length}
          aria-invalid={invalid || undefined}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onChange={(e) => {
            const next = e.target.value.replace(/\D/g, "").slice(0, length);
            onChange(next);
            if (next.length === length) onComplete?.(next);
          }}
          // The real input covers the boxes but is invisible; the caret is hidden.
          className="absolute inset-0 z-10 h-full w-full cursor-text bg-transparent text-transparent caret-transparent opacity-0 outline-none selection:bg-transparent"
        />
        <div aria-hidden className="grid gap-2" style={{ gridTemplateColumns: `repeat(${length}, minmax(0, 1fr))` }}>
          {Array.from({ length }, (_, i) => {
            const isActive = focused && (i === digits.length || (i === length - 1 && digits.length === length));
            return (
              <div
                key={i}
                className={cn(
                  "grid h-14 place-items-center rounded-chip border-[1.5px] bg-surface font-display text-h1 text-ink tabular-nums",
                  invalid ? "border-danger" : isActive ? "border-brand ring-2 ring-brand/25" : "border-ink-3/30",
                )}
              >
                {digits[i] ?? ""}
              </div>
            );
          })}
        </div>
      </div>
      <p className="mt-2 text-small text-ink-3">{hint ?? t("hint")}</p>
    </div>
  );
}
