"use client";

import { CalendarDays } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Locale } from "@/i18n/config";
import { dayDate } from "@/lib/attendance/format";
import { cn } from "@/lib/utils";

/** One look for every "pick one" chip. The colour follows the choice in the page itself, before any code has loaded. */
export const pickChip =
  "pressable relative inline-flex min-h-11.5 max-w-full cursor-pointer items-center justify-center rounded-pill border-[1.5px] border-line bg-surface px-3.5 py-1 text-center text-body font-semibold text-ink has-[:checked]:border-brand has-[:checked]:bg-brand has-[:checked]:text-white has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand/40";

/** A row of radio buttons drawn as chips: plain boxes of the form, so a choice made before our code runs counts. */
export function Pick({ name, value, options, onPick, testId, row: inRow, look }: { name: string; value: string; options: { v: string; label: ReactNode }[]; onPick: (v: string) => void; testId?: string; /** In a row that scrolls sideways. */ row?: boolean; /** Another look than a chip. */ look?: string }) {
  const row = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const on = row.current?.querySelector<HTMLInputElement>("input:checked")?.value;
    if (on !== undefined && on !== value) onPick(on);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once: a choice made before this code ran
  }, []);
  return (
    <span ref={row} className="contents">
      {options.map((o) => (
        <label key={o.v} className={look ?? cn(pickChip, inRow && "max-w-60 shrink-0 snap-start")} data-testid={testId} data-v={o.v}>
          <input type="radio" name={name} value={o.v} defaultChecked={o.v === value} onChange={() => onPick(o.v)} className="sr-only" />
          <span className="min-w-0 break-words">{o.label}</span>
        </label>
      ))}
    </span>
  );
}

/**
 * Days as chips, and "Another day": the phone's own calendar, right on the chip. The form gets `date` (a chip) or
 * `later` (another day); a chip empties the other. With `later` the chips stand in one row that scrolls sideways, and
 * the calendar has its own line with these words.
 */
export function DayChips({ label, days, value, min, max, onDay, later }: { label: string; days: { d: string; label: string }[]; value: string; min: string; max: string; onDay: (d: string) => void; later?: { label: string; note: string } }) {
  const t = useTranslations("dateField");
  const locale = useLocale() as Locale;
  const other = useRef<HTMLInputElement>(null);
  const chips = useRef<HTMLDivElement>(null);
  const [own, setOwn] = useState(days.some((x) => x.d === value) ? "" : value);
  useEffect(() => {
    // The chosen day stands where it can be seen, also when it is the ninth.
    if (later) chips.current?.querySelector(":checked")?.parentElement?.scrollIntoView({ block: "nearest", inline: "nearest" });
    const typed = other.current?.value;
    if (typed && typed !== value) {
      setOwn(typed);
      onDay(typed);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once: a day picked before this code ran
  }, []);
  const calendar = (
    <span className={cn(pickChip, "date-col", own && "border-brand bg-brand text-white")}>
      <span aria-hidden className="inline-flex items-center gap-1.5">
        <CalendarDays className="size-4.5 shrink-0" />
        {own ? dayDate(own, locale) : (later?.label ?? t("another"))}
      </span>
      <input
        ref={other}
        type="date"
        name="later"
        aria-label={later?.label ?? t("another")}
        min={min}
        max={max}
        value={own}
        // A computer opens its calendar only from the small sign, which nobody can see here.
        onClick={(e) => {
          try {
            e.currentTarget.showPicker();
          } catch {}
        }}
        onChange={(e) => {
          const d = e.target.value;
          setOwn(d);
          onDay(d || (days[0]?.d ?? ""));
        }}
        className="absolute inset-0 size-full cursor-pointer opacity-0"
        data-testid="day-other"
      />
    </span>
  );
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1.5 text-body font-semibold text-ink">{label}</legend>
      <div ref={chips} className={later ? "snap-row -mx-4 flex items-center scroll-px-4 gap-2 overflow-x-auto px-4 py-0.5 empty:hidden" : "flex flex-wrap gap-2"} data-testid="day-chips">
        {days.length > 0 && (
          <Pick
            // A new day moves the row on: it starts again, so the day the screen names is also the one the form sends.
            key={own ? "own" : days[0]!.d}
            row={!!later}
            name="date"
            value={own ? "" : value}
            options={days.map((x) => ({ v: x.d, label: x.label }))}
            onPick={(d) => {
              setOwn("");
              onDay(d);
            }}
            testId="day-chip"
          />
        )}
        {!later && calendar}
      </div>
      {later && (
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
          {calendar}
          <span className="text-small text-ink-2">{later.note}</span>
        </div>
      )}
    </fieldset>
  );
}
