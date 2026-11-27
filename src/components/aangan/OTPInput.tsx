"use client";

import { useId, useRef, useState, useSyncExternalStore } from "react";

const noSubscribe = () => () => {};
const clipboardReadable = () => typeof navigator.clipboard?.readText === "function";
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
  // Show "Paste code" only where the browser can read the clipboard on a tap (false while server-rendering).
  const canPaste = useSyncExternalStore(noSubscribe, clipboardReadable, () => false);
  const digits = value.slice(0, length).split("");

  /** Takes the first run of `length` digits from anything (e.g. "Your code: 875408"), else all digits. */
  const extract = (text: string) => {
    const run = text.match(new RegExp(`\\d{${length}}`))?.[0];
    return (run ?? text.replace(/\D/g, "")).slice(0, length);
  };
  const accept = (text: string) => {
    const next = extract(text);
    onChange(next);
    if (next.length === length) onComplete?.(next);
  };

  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={id} className="block text-body font-semibold text-ink">
          {t("label")}
        </label>
        {canPaste && !disabled && (
          <button
            type="button"
            className="pressable -mr-2 min-h-11 shrink-0 px-2 text-body font-semibold text-brand"
            onClick={async () => {
              try {
                accept(await navigator.clipboard.readText());
                ref.current?.focus();
              } catch {
                ref.current?.focus(); // permission refused: long-press → Paste still works
              }
            }}
          >
            {t("paste")}
          </button>
        )}
      </div>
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
          aria-invalid={invalid || undefined}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          // No maxLength: it would cut a pasted "Your code: 875408" to "Your c" before we read the digits.
          onPaste={(e) => {
            e.preventDefault();
            accept(e.clipboardData.getData("text"));
          }}
          onChange={(e) => accept(e.target.value)}
          // The real input covers the boxes with transparent text and caret. Not opacity:0 — iPhone
          // won't offer "Paste" on a fully invisible field.
          className="absolute inset-0 z-10 h-full w-full cursor-text border-0 bg-transparent text-transparent caret-transparent outline-none selection:bg-transparent"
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
