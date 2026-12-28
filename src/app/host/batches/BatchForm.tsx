"use client";

import { PriceHelp } from "@/components/aangan/price/PriceHelp";
import { CHILD_ORDER, normaliseTo, rangeText } from "@/lib/rules/age-range";
import { Check, Plus } from "lucide-react";
import { ConfirmSheet } from "@/components/aangan/ConfirmSheetLazy";
import { NewTag } from "@/components/aangan/NewTag";
import { ToolOffer } from "@/components/aangan/tools/ToolOffer";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useId, useMemo, useState, useTransition, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { TIME_OPTIONS, timeRange } from "@/lib/host/timings";
import {
  AGE_BANDS,
  batchProblem,
  CAPACITY_CHIPS,
  CAPACITY_MAX,
  FEE_CHIPS,
  FEE_CYCLES,
  FEE_MAX,
  NAME_MAX,
  plusHour,
  START_CHIPS,
  oldAutoName,
  suggestName,
  type AgeBand,
  type BatchDraft,
} from "@/lib/roster/batch-name";
import { notify } from "@/lib/toast";
import { useEarlyWords } from "@/lib/use-early-words";
import { cn } from "@/lib/utils";
import type { DayTimes } from "@/lib/roster/format";
import { saveBatch } from "./actions";

// Loads only when a new day would go over capacity (S6a), so the form stays small.

const chip = (on: boolean) =>
  cn(
    "pressable inline-flex min-h-11 items-center justify-center gap-1.5 rounded-pill border-[1.5px] px-3 text-body font-semibold",
    on ? "border-brand bg-brand text-white" : "border-line bg-surface text-ink",
  );
const example = "pressable inline-flex min-h-11 max-w-full items-center gap-1.5 rounded-pill bg-brand-tint px-3 py-2 text-left text-body font-medium text-brand";
const input = "min-h-[52px] w-full rounded-chip border-[1.5px] border-field bg-surface px-3 text-body text-ink outline-none focus:border-brand";

// S9c V-10: groups add to (or take away from) the ticked days, so Weekdays + Weekends together = every day.
const SHORTCUTS = [
  { key: "weekdays", days: [1, 2, 3, 4, 5] },
  { key: "weekends", days: [6, 7] },
  { key: "everyDay", days: [1, 2, 3, 4, 5, 6, 7] },
] as const;

/** Minutes between two "HH:MM" times. */
const minutes = (from: string, to: string) => {
  const m = (hm: string) => Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3, 5));
  return m(to) - m(from);
};
/** S9c E-3: a class longer than this asks "Right?" once before saving (never blocks). */
const LONG_MINUTES = 180;

/**
 * New / edit batch (S5). Examples to tap everywhere (DESIGN §8): style, days, start time, age group, seats, fee
 * and cycle are all chips; the name fills itself in with the style ("Kathak") until the host types their own.
 * Editing a batch whose name the app made before S6b ("Kathak · Mon Wed · 4:30") shortens it to the style; saving keeps that.
 */
export function BatchForm({
  id,
  initial,
  initialDayTimes = null,
  initialFeeByDays = null,
  styles,
  fallbackStyle,
  addDay = null,
  feeTypes = true,
  feeOffer = false,
  feeNew = false,
  timeNote,
}: {
  id: string | null;
  initial: BatchDraft | null;
  /** S6d: the batch's different times on some weekdays. */
  initialDayTimes?: DayTimes | null;
  /** S7: monthly fee by days a week. */
  initialFeeByDays?: Record<string, number> | null;
  styles: string[];
  fallbackStyle: string;
  /** S9c V-9: "Add a class today" from Today ticks today's weekday (1 = Mon … 7 = Sun); the host still taps Save. */
  addDay?: number | null;
  /** Extra tools › Per-class and one-time fees. Off: only monthly, so the "how often" chips are not shown (a batch that
   *  already has another fee type keeps the chips, so it can still be changed back). */
  feeTypes?: boolean;
  /** R4b: that tool is Off and may be offered, once she types 0 as the monthly fee. */
  feeOffer?: boolean;
  /** Turned on and not seen yet. */
  feeNew?: boolean;
  /** R2b: under the times of a batch that exists: they change this week too (the page draws it). */
  timeNote?: ReactNode;
}) {
  const t = useTranslations("roster");
  const tw = useTranslations("when");
  const te = useTranslations("extraTools");
  const router = useRouter();
  const ids = useId();
  const words = useMemo(
    () => ({ days: [1, 2, 3, 4, 5, 6, 7].map((n) => tw(`d${n}` as "d1")), weekdays: tw("weekdays"), weekends: tw("weekends"), everyDay: tw("everyDay") }),
    [tw],
  );
  const [shortened] = useState(() => (initial ? oldAutoName(initial.name, words) : null));
  const [v, setV] = useState<BatchDraft>(() =>
    initial
      ? { ...initial, name: shortened ?? initial.name, days: addDay && !initial.days.includes(addDay) ? [...initial.days, addDay].sort((a, b) => a - b) : initial.days }
      : { name: "", days: [], start: "", end: "", age_band: "", capacity: null, fee: null, cycle: "monthly" },
  );
  const [style, setStyle] = useState<string | null>(null);
  const [nameTouched, setNameTouched] = useState(initial !== null);
  const tx = useTranslations("content");
  const [problem, setProblem] = useState<string | null>(null);
  // S9c E-3: the length of a long class, shown once with Yes / Fix before saving.
  const [long, setLong] = useState<string | null>(null);
  const [pending, start] = useTransition();
  // null = never opened (sheet code not loaded yet).
  const [over, setOver] = useState<{ live: number; capacity: number; open: boolean } | null>(null);
  // S6d: a different time on some weekdays. Days left on the usual time are dropped when saving.
  const [dayTimes, setDayTimes] = useState<DayTimes>(() => ({ ...(initialDayTimes ?? {}) }));
  const [split, setSplit] = useState(() => Object.keys(initialDayTimes ?? {}).length > 0);
  const timeFor = (d: number): [string, string] => dayTimes[String(d)] ?? [v.start, v.end];
  const setDayTime = (d: number, s: string, e: string) => {
    setProblem(null);
    setDayTimes((cur) => ({ ...cur, [String(d)]: [s, !e || e <= s ? plusHour(s) : e] }));
  };
  // S7: fee by days a week (monthly only). Blank = the batch fee.
  const [byDays, setByDays] = useState<Record<string, number | null>>(() => ({ ...(initialFeeByDays ?? {}) }));
  const [feePlans, setFeePlans] = useState(() => Object.keys(initialFeeByDays ?? {}).length > 0);
  const cleanFeeByDays = (): Record<string, number> =>
    feePlans && v.cycle === "monthly"
      ? Object.fromEntries(
          Object.entries(byDays).filter((x): x is [string, number] => Number(x[0]) <= v.days.length && x[1] !== null && x[1] > 0 && x[1] !== v.fee),
        )
      : {};
  /** Only the batch's own days, only times that differ from the usual one. */
  const cleanDayTimes = (): DayTimes =>
    split
      ? Object.fromEntries(
          v.days
            .map((d) => [String(d), dayTimes[String(d)]] as const)
            .filter((x): x is readonly [string, [string, string]] => !!x[1] && (x[1][0] !== v.start || x[1][1] !== v.end)),
        )
      : {};

  const update = (patch: Partial<BatchDraft>, nextStyle: string | null = style) => {
    setProblem(null);
    setV((cur) => {
      const next = { ...cur, ...patch };
      if (!nameTouched) next.name = suggestName(nextStyle ?? fallbackStyle);
      return next;
    });
  };
  const toggleDay = (d: number) => update({ days: v.days.includes(d) ? v.days.filter((x) => x !== d) : [...v.days, d].sort((a, b) => a - b) });
  const hasAll = (a: readonly number[]) => a.every((d) => v.days.includes(d));
  const toggleGroup = (a: readonly number[]) =>
    update({ days: hasAll(a) ? v.days.filter((d) => !a.includes(d)) : [...new Set([...v.days, ...a])].sort((x, y) => x - y) });
  const pickStart = (s: string) => {
    setLong(null);
    update({ start: s, end: !v.end || v.end <= s ? plusHour(s) : v.end });
  };
  // S9c E-2 / Q3: a time chip fills Starts, and Ends = Starts + 1 hr. One value, shown in the pickers.
  const pickChip = (s: string) => {
    setLong(null);
    update({ start: s, end: plusHour(s) });
  };
  const lengthText = (mins: number) => (mins % 60 ? t("hoursMins", { h: Math.floor(mins / 60), m: mins % 60 }) : t("hours", { h: mins / 60 }));

  const save = (allowOver = false, lengthOk = false) => {
    const p = batchProblem(v);
    if (p) return setProblem(t(`problem.${p}`));
    const dt = cleanDayTimes();
    if (Object.values(dt).some(([s, e]) => !s || !e || e <= s)) return setProblem(t("problem.dayTimes"));
    const longest = Math.max(minutes(v.start, v.end), ...Object.values(dt).map(([s, e]) => minutes(s, e)));
    if (!lengthOk && longest > LONG_MINUTES) return setLong(lengthText(longest));
    setLong(null);
    // Sent only when there is something to save or clear.
    const sendTimes = Object.keys(dt).length > 0 || Object.keys(initialDayTimes ?? {}).length > 0 ? dt : null;
    const fb = cleanFeeByDays();
    const sendFees = Object.keys(fb).length > 0 || Object.keys(initialFeeByDays ?? {}).length > 0 ? fb : null;
    start(async () => {
      const r = await saveBatch(id, { ...v, name: v.name.trim() }, allowOver, sendTimes, sendFees).catch(() => ({ ok: false, problem: "failed" }) as const);
      if (!r.ok && r.problem === "over") return setOver({ live: r.live, capacity: r.capacity, open: true });
      if (!r.ok && r.problem === "content") return setProblem(tx(r.content.kind, { word: r.content.word }));
      if (!r.ok) return setProblem(t(r.problem === "invalid" ? "problem.name" : r.problem === "too_many" ? "problem.too_many" : "problem.failed"));
      setOver(null);
      void notify(r.reset > 0 ? `${t("saved")}. ${t("daysReset", { n: r.reset })}` : t("saved"), r.reset > 0 ? { duration: 8000 } : {});
      router.push(`/host/batches/${r.id}`);
      router.refresh();
    });
  };

  const boxes = useEarlyWords<HTMLDivElement>((typed) => {
    const name = typed("name") ?? "";
    const from = typed("from") ?? "";
    const n = (x: string | null) => (x?.replace(/\D/g, "") ? Number(x.replace(/\D/g, "")) : null);
    if (name !== v.name) setNameTouched(true);
    // A saved time that isn't one of the half hours stands as "—" in the list: an empty list never takes a time away.
    setV((cur) => ({
      ...cur,
      name,
      ...(from && from !== cur.start ? { start: from, end: typed("to") || plusHour(from) } : { end: typed("to") || cur.end }),
      capacity: n(typed("capacity")),
      fee: n(typed("fee")),
    }));
  });
  const numberField = (value: number | null, set: (n: number | null) => void, label: string, max: number, testId: string) => (
    <div className="mt-2">
      <label htmlFor={`${ids}-${testId}`} className="mb-1 block text-small font-semibold text-ink-2">{label}</label>
      <input
        id={`${ids}-${testId}`}
        name={testId}
        data-testid={testId}
        inputMode="numeric"
        pattern="[0-9]*"
        autoComplete="off"
        value={value === null ? "" : String(value)}
        onChange={(e) => {
          const digits = e.target.value.replace(/\D/g, "").slice(0, String(max).length);
          set(digits ? Number(digits) : null);
        }}
        className={input}
      />
    </div>
  );

  return (
    <div ref={boxes} className="space-y-6">
      {/* S9c E-1: "What is it?" is the batch name itself, filled in; ideas below fill it (not buttons that add a batch). */}
      <section>
        <label htmlFor={`${ids}-name`} className="mb-1 block text-body font-semibold text-ink">{t("styleTitle")}</label>
        <input
          id={`${ids}-name`}
          name="name"
          data-testid="batch-name"
          value={v.name}
          maxLength={NAME_MAX}
          autoComplete="off"
          onChange={(e) => {
            setNameTouched(true);
            setProblem(null);
            setV((cur) => ({ ...cur, name: e.target.value }));
          }}
          className={input}
        />
        {/* Said only once a name stands there: an empty box isn't "filled in for you". */}
        {v.name && <p className="mt-1 text-small text-ink-3" data-testid="name-hint">{shortened ? t("nameShortened") : t("nameHint")}</p>}
        {styles.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-2" data-testid="name-ideas">
            <span className="text-small font-semibold text-ink-2">{t("ideasLabel")}</span>
            {styles.map((s) => {
              const on = v.name === suggestName(s);
              return (
                <button
                  key={s}
                  type="button"
                  aria-pressed={on}
                  onClick={() => {
                    setStyle(s);
                    setNameTouched(true);
                    setProblem(null);
                    setV((cur) => ({ ...cur, name: suggestName(s) }));
                  }}
                  className={cn(on ? chip(true) : example, "text-small")}
                >
                  {on && <Check className="chip-pop size-4 shrink-0" aria-hidden />}
                  <span className="break-words">{s}</span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      <section>
        <h2 className="mb-2 text-body font-semibold text-ink">{t("daysTitle")}</h2>
        <div className="grid grid-cols-4 gap-2" role="group" aria-label={t("daysTitle")}>
          {[1, 2, 3, 4, 5, 6, 7].map((d) => (
            <button key={d} type="button" aria-pressed={v.days.includes(d)} onClick={() => toggleDay(d)} className={chip(v.days.includes(d))}>
              {tw(`d${d}` as "d1")}
            </button>
          ))}
        </div>
        <div className="mt-2 flex flex-wrap gap-2">
          {SHORTCUTS.map((s) => (
            <button key={s.key} type="button" aria-pressed={hasAll(s.days)} onClick={() => toggleGroup(s.days)} className={cn(chip(hasAll(s.days)), "text-small")} data-testid={`days-${s.key}`}>
              {tw(s.key)}
            </button>
          ))}
        </div>
      </section>

      <section>
        <h2 className="mb-2 text-body font-semibold text-ink">{t("timeTitle")}</h2>
        <div className="flex flex-wrap gap-2">
          {START_CHIPS.map((s) => (
            <button key={s} type="button" aria-pressed={v.start === s} onClick={() => pickChip(s)} className={chip(v.start === s)} data-testid="start-chip">
              {timeRange(s)}
            </button>
          ))}
        </div>
        <div className="time-pair mt-3">
          <div>
            <label htmlFor={`${ids}-from`} className="mb-1 block text-small font-semibold text-ink-2">{t("fromLabel")}</label>
            <select id={`${ids}-from`} name="from" value={v.start} onChange={(e) => e.target.value && pickStart(e.target.value)} className={input}>
              <option value="">—</option>
              {TIME_OPTIONS.map((o) => (
                <option key={o} value={o}>{timeRange(o)}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor={`${ids}-to`} className="mb-1 block text-small font-semibold text-ink-2">{t("toLabel")}</label>
            <select
              id={`${ids}-to`}
              name="to"
              value={v.end}
              disabled={!v.start}
              onChange={(e) => {
                setLong(null);
                update({ end: e.target.value });
              }}
              className={cn(input, "disabled:opacity-50")}
            >
              <option value="">—</option>
              {TIME_OPTIONS.filter((o) => !v.start || o > v.start).map((o) => (
                <option key={o} value={o}>{timeRange(o)}</option>
              ))}
            </select>
          </div>
        </div>
        {v.days.length > 1 && v.start && v.end && (
          <div className="mt-3">
            <button
              type="button"
              aria-expanded={split}
              onClick={() => setSplit((o) => !o)}
              className={cn(chip(false), "text-small")}
              data-testid="split-times"
            >
              {split ? <Check className="size-4 shrink-0" aria-hidden /> : <Plus className="size-4 shrink-0" aria-hidden />}
              {t("splitTimes")}
            </button>
            {split && (
              <div className="mt-3 space-y-2 rounded-card bg-surface p-3 shadow-card" data-testid="day-times">
                <p className="text-small text-ink-2">{t("splitHint")}</p>
                {v.days.map((d) => {
                  const [s, e] = timeFor(d);
                  return (
                    <div key={d} className="time-pair-row" data-testid="day-time-row">
                      <span className="text-body font-semibold text-ink">{tw(`d${d}` as "d1")}</span>
                      <select aria-label={`${tw(`d${d}` as "d1")} · ${t("fromLabel")}`} value={s} onChange={(ev) => setDayTime(d, ev.target.value, e)} className={input} data-testid={`day-from-${d}`}>
                        {TIME_OPTIONS.map((o) => (
                          <option key={o} value={o}>{timeRange(o)}</option>
                        ))}
                      </select>
                      <select aria-label={`${tw(`d${d}` as "d1")} · ${t("toLabel")}`} value={e} onChange={(ev) => setDayTime(d, s, ev.target.value)} className={input} data-testid={`day-to-${d}`}>
                        {TIME_OPTIONS.filter((o) => o > s).map((o) => (
                          <option key={o} value={o}>{timeRange(o)}</option>
                        ))}
                      </select>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
        {timeNote && <div className="mt-3">{timeNote}</div>}
      </section>

      <section>
        <h2 className="mb-2 text-body font-semibold text-ink">{t("ageTitle")}</h2>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t("ageTitle")}>
          {AGE_BANDS.map((a) => (
            <button
              key={a}
              type="button"
              role="radio"
              aria-checked={v.age_band === a}
              onClick={() => update({ age_band: a, age_band_to: normaliseTo(a, v.age_band_to) as AgeBand | null })}
              className={chip(v.age_band === a)}
            >
              {a === "adults" ? t("adults") : a.replace("-", "–")}
            </button>
          ))}
        </div>
        {/* S10d Part F: optional "up to" for a range ("Ages 5–10"); only child bands above the start. */}
        {v.age_band && v.age_band !== "adults" && v.age_band !== "11-13" && (
          <>
            <h3 className="mt-3 mb-2 text-small font-semibold text-ink-2">{t("ageToTitle")}</h3>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t("ageToTitle")} data-testid="age-to">
              <button type="button" role="radio" aria-checked={!v.age_band_to} onClick={() => update({ age_band_to: null })} className={chip(!v.age_band_to)}>
                {t("ageToNone")}
              </button>
              {CHILD_ORDER.filter((b) => normaliseTo(v.age_band, b)).map((b) => (
                <button key={b} type="button" role="radio" aria-checked={v.age_band_to === b} onClick={() => update({ age_band_to: b })} className={chip(v.age_band_to === b)}>
                  {rangeText(v.age_band, b)}
                </button>
              ))}
            </div>
          </>
        )}
      </section>

      <section>
        <h2 className="mb-2 text-body font-semibold text-ink">{t("capacityTitle")}</h2>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t("capacityTitle")}>
          {CAPACITY_CHIPS.map((c) => (
            <button key={c} type="button" role="radio" aria-checked={v.capacity === c} onClick={() => update({ capacity: c })} className={cn(chip(v.capacity === c), "min-w-14")}>
              {c}
            </button>
          ))}
        </div>
        {numberField(v.capacity, (n) => update({ capacity: n }), t("capacityOther"), CAPACITY_MAX, "capacity")}
      </section>

      <section>
        <h2 className="mb-2 text-body font-semibold text-ink">{t("feeTitle")}</h2>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t("feeTitle")}>
          {FEE_CHIPS.map((f) => (
            <button key={f} type="button" role="radio" aria-checked={v.fee === f} onClick={() => update({ fee: f })} className={chip(v.fee === f)}>
              ₹{f.toLocaleString("en-IN")}
            </button>
          ))}
        </div>
        {numberField(v.fee, (n) => update({ fee: n }), t("feeOther"), FEE_MAX, "fee")}
        {/* S13a Part 4: her own arithmetic; "Use" fills the fee, she still saves. */}
        <PriceHelp per="class" times={v.cycle === "monthly"} onUse={(n) => update({ fee: Math.min(n, FEE_MAX) })} />
        {v.cycle === "monthly" && v.days.length > 1 && v.fee !== null && v.fee > 0 && (
          <div className="mt-3">
            <button type="button" aria-expanded={feePlans} onClick={() => setFeePlans((o) => !o)} className={cn(chip(false), "text-small")} data-testid="fee-plans">
              {feePlans ? <Check className="size-4 shrink-0" aria-hidden /> : <Plus className="size-4 shrink-0" aria-hidden />}
              {t("feePlans")}
            </button>
            {feePlans && (
              <div className="mt-3 space-y-2 rounded-card bg-surface p-3 shadow-card" data-testid="fee-plan-rows">
                <p className="text-small text-ink-2">{t("feePlansHint", { fee: `₹${v.fee.toLocaleString("en-IN")}` })}</p>
                {Array.from({ length: v.days.length }, (_, i) => i + 1).map((n) => (
                  <div key={n} className="grid grid-cols-[1fr_8rem] items-center gap-2">
                    <label htmlFor={`${ids}-plan-${n}`} className="text-body text-ink">{t("daysAWeek", { n })}</label>
                    <input
                      id={`${ids}-plan-${n}`}
                      data-testid={`fee-plan-${n}`}
                      inputMode="numeric"
                      pattern="[0-9]*"
                      autoComplete="off"
                      placeholder={String(v.fee)}
                      value={byDays[String(n)] ? String(byDays[String(n)]) : ""}
                      onChange={(e) => {
                        const digits = e.target.value.replace(/\D/g, "").slice(0, String(FEE_MAX).length);
                        setProblem(null);
                        setByDays((cur) => ({ ...cur, [String(n)]: digits ? Number(digits) : null }));
                      }}
                      className={input}
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
        {/* The moment of need: what she typed stays, and the choice opens right here. */}
        {feeOffer && !feeTypes && v.cycle === "monthly" && v.fee === 0 && <ToolOffer tool="fee_types" from="batch-form" title={te("ask.fee_types.title")} body={te("ask.fee_types.body")} className="mt-3" />}
        {(feeTypes || (!!initial && initial.cycle !== "monthly")) && (
          <>
            <h3 className="mt-4 mb-2 flex flex-wrap items-center gap-2 text-body font-semibold text-ink">
              {t("cycleTitle")}
              {feeNew && <NewTag>{te("new")}</NewTag>}
            </h3>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t("cycleTitle")} data-testid="fee-cycle">
              {FEE_CYCLES.map((c) => (
                <button key={c} type="button" role="radio" aria-checked={v.cycle === c} onClick={() => update({ cycle: c })} className={chip(v.cycle === c)}>
                  {t(`cycle.${c}`)}
                </button>
              ))}
            </div>
          </>
        )}
      </section>

      {/* Save stays in reach on this long form (2–3 screens at Bigger text), like "Add students" (S7b audit).
          The problem line sits in the same bar, so tapping Save mid-form shows why it didn't save. */}
      <div className="above-host-nav sticky z-20 -mx-4 border-t border-line bg-surface/95 px-4 pt-3 backdrop-blur-sm">
        {problem && (
          <p role="alert" className="mb-3 text-body font-semibold text-danger">
            {problem}
          </p>
        )}
        {long && (
          <div className="mb-3" data-testid="long-check">
            <p role="alert" className="text-body font-semibold text-ink">{t("longCheck", { length: long })}</p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <Button type="button" variant="secondary" onClick={() => save(false, true)} disabled={pending} data-testid="long-yes">
                {t("longYes")}
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  setLong(null);
                  document.getElementById(`${ids}-to`)?.focus();
                }}
                data-testid="long-fix"
              >
                {t("longFix")}
              </Button>
            </div>
          </div>
        )}
        <Button type="button" onClick={() => save()} disabled={pending || !!long} aria-busy={pending} data-testid="save-batch" className="w-full">
          {pending ? t("saving") : t("save")}
        </Button>
      </div>
      {over !== null && (
        <ConfirmSheet
          open={over.open}
          onOpenChange={(o) => setOver({ ...over, open: o })}
          title={t("dayOverTitle")}
          body={t("dayOverBody", { live: over.live, capacity: over.capacity })}
          confirm={t("overYes")}
          cancel={t("cancel")}
          pending={pending}
          onConfirm={() => save(true, true)}
        />
      )}
    </div>
  );
}
