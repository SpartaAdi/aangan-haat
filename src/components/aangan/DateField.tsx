"use client";

import { CalendarDays } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useId, useRef, useState, useSyncExternalStore } from "react";
import type { Locale } from "@/i18n/config";
import { dayChips } from "@/lib/attendance/day-chips";
import { dayDate } from "@/lib/attendance/format";
import { addDays, indiaToday } from "@/lib/attendance/rules";
import { cn } from "@/lib/utils";

const chip = "pressable inline-flex min-h-11.5 items-center rounded-pill border-[1.5px] px-3.5 text-body font-semibold";
const on = "border-brand bg-brand text-white";
const off = "border-line bg-surface text-ink";
const never = () => () => {};
const isDate = (v: string | undefined): v is string => /^\d{4}-\d{2}-\d{2}$/.test(v ?? "");

/**
 * R1 · G.5: one date box for the whole app. It shows the day in letters ("Thu, 24 Dec"), never 24/12 or 12/24.
 * A tap opens our own days (today, tomorrow, the next five) and "Another day", which is the phone's own calendar.
 *
 * The real `<input type="date">` is always there, see-through: it holds the value for the form, the label belongs to
 * it, a keyboard or screen reader uses it, and before our script has loaded a tap opens the phone's calendar.
 * `quick={false}`: the screen already offers its own days, so the box opens the calendar straight away.
 */
export function DateField({
  label,
  labelClassName = "block text-body-strong text-ink",
  value,
  defaultValue = "",
  onValue,
  quick = true,
  id: givenId,
  className,
  min,
  max,
  required,
  readOnly,
  ...input
}: {
  /** Left out: the caller has its own label (`aria-label` or `htmlFor`). */
  label?: string;
  labelClassName?: string;
  value?: string;
  defaultValue?: string;
  onValue?: (iso: string) => void;
  quick?: boolean;
  id?: string;
  className?: string;
  min?: string;
  max?: string;
  required?: boolean;
  readOnly?: boolean;
  name?: string;
  "aria-label"?: string;
  "data-testid"?: string;
}) {
  const t = useTranslations("dateField");
  const locale = useLocale() as Locale;
  const auto = useId();
  const id = givenId ?? auto;
  const real = useRef<HTMLInputElement>(null);
  const changed = useRef(false);
  const ready = useSyncExternalStore(never, () => true, () => false);
  const [own, setOwn] = useState(defaultValue);
  // R5b · a form left open overnight offered yesterday. Its day moves on with the screen (src/lib/visit.ts, newDay), unless somebody chose one.
  const [offered, setOffered] = useState(defaultValue);
  if (offered !== defaultValue) {
    setOffered(defaultValue);
    if (own === offered) setOwn(defaultValue);
  }
  const [open, setOpen] = useState(false);
  const day = value ?? own;
  const today = open ? indiaToday() : "";
  const days = open ? dayChips(today, min, max) : [];

  /** Same road as the phone's calendar: the real box changes and says so, so forms and screens hear it once. */
  const pick = (iso: string) => {
    const el = real.current!;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(el, iso);
    el.dispatchEvent(new Event("input", { bubbles: true }));
    setOpen(false);
  };
  const name = (d: string) => (d === today ? t("today") : d === addDays(today, 1) ? t("tomorrow") : d === addDays(today, -1) ? t("yesterday") : dayDate(d, locale));

  return (
    <div className={cn("date-col min-w-0", className)} data-dates={open ? "open" : "closed"}>
      {label && (
        <label
          htmlFor={id}
          className={cn("mb-1.5", labelClassName)}
          onClick={(e) => {
            if (!quick || readOnly) return;
            e.preventDefault();
            setOpen(true);
          }}
        >
          {label}
        </label>
      )}
      <div className="relative">
        {/* For the finger and the eye; a screen reader reads the real box, which says the same day. */}
        <button
          type="button"
          tabIndex={-1}
          aria-hidden
          disabled={readOnly}
          onClick={() => setOpen(!open)}
          className="date-box flex min-h-13 w-full items-center gap-2 rounded-chip border-[1.5px] border-field bg-surface px-3 text-left text-body text-ink disabled:border-line disabled:bg-transparent"
          data-testid="date-box"
        >
          <span className={cn("min-w-0 flex-1 truncate", !isDate(day) && "text-ink-2")} suppressHydrationWarning>
            {isDate(day) ? dayDate(day, locale) : t("choose")}
          </span>
          <CalendarDays className="size-5 shrink-0 text-ink-3" aria-hidden />
        </button>
        <div className={open ? "swap-in mt-2 flex flex-wrap gap-2" : "contents"} data-testid={open ? "date-days" : undefined}>
          {days.map((d) => (
            <button key={d} type="button" aria-pressed={d === day} onClick={() => pick(d)} className={cn(chip, d === day ? on : off)} data-testid="date-day">
              {name(d)}
            </button>
          ))}
          {open && !required && isDate(day) && (
            <button key="none" type="button" onClick={() => pick("")} className={cn(chip, off)} data-testid="date-none">
              {t("none")}
            </button>
          )}
          <span key="real" className={open ? cn(chip, "relative", isDate(day) && !days.includes(day) ? on : off) : cn("absolute inset-0", (readOnly || (quick && ready)) && "pointer-events-none")}>
            {open && t("another")}
            <input
              {...input}
              ref={real}
              id={id}
              type="date"
              value={day}
              min={min}
              max={max}
              required={required}
              readOnly={readOnly}
              // Picked in the phone's calendar: our days close after it does (a tap on one of them still counts first).
              onBlur={() => changed.current && setTimeout(() => setOpen(false), 250)}
              onFocus={() => (changed.current = false)}
              onChange={(e) => {
                changed.current = true;
                if (value === undefined) setOwn(e.target.value);
                onValue?.(e.target.value);
              }}
              onClick={(e) => {
                try {
                  if (!readOnly) e.currentTarget.showPicker(); // a computer opens it only from the small icon otherwise
                } catch {
                  /* the phone opens it by itself */
                }
              }}
              className="date-real absolute inset-0 size-full cursor-pointer opacity-0"
            />
          </span>
        </div>
      </div>
    </div>
  );
}
