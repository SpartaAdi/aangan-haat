"use client";

import { Check, Plus } from "lucide-react";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useId, useMemo, useState, useTransition } from "react";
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
  type BatchDraft,
} from "@/lib/roster/batch-name";
import { notify } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { saveBatch } from "./actions";

// Loads only when a new day would go over capacity (S6a), so the form stays small.
const ConfirmSheet = dynamic(() => import("@/components/aangan/ConfirmSheet").then((m) => m.ConfirmSheet), { ssr: false });

const chip = (on: boolean) =>
  cn(
    "pressable inline-flex min-h-11 items-center justify-center gap-1.5 rounded-chip border-[1.5px] px-3 text-body font-semibold",
    on ? "border-brand bg-brand text-white" : "border-ink-3/40 bg-surface text-ink",
  );
const example = "pressable inline-flex min-h-11 max-w-full items-center gap-1.5 rounded-chip border border-brand/30 bg-brand-tint px-3 py-2 text-left text-body font-medium text-brand";
const input = "min-h-[52px] w-full rounded-chip border-[1.5px] border-ink-3/40 bg-surface px-3 text-body text-ink outline-none focus:border-brand";

const SHORTCUTS = [
  { key: "weekdays", days: [1, 2, 3, 4, 5] },
  { key: "weekends", days: [6, 7] },
] as const;

/**
 * New / edit batch (S5). Examples to tap everywhere (DESIGN §8): style, days, start time, age group, seats, fee
 * and cycle are all chips; the name fills itself in with the style ("Kathak") until the host types their own.
 * Editing a batch whose name the app made before S6b ("Kathak · Mon Wed · 4:30") shortens it to the style; saving keeps that.
 */
export function BatchForm({ id, initial, styles, fallbackStyle }: { id: string | null; initial: BatchDraft | null; styles: string[]; fallbackStyle: string }) {
  const t = useTranslations("roster");
  const tw = useTranslations("when");
  const router = useRouter();
  const ids = useId();
  const words = useMemo(
    () => ({ days: [1, 2, 3, 4, 5, 6, 7].map((n) => tw(`d${n}` as "d1")), weekdays: tw("weekdays"), weekends: tw("weekends"), everyDay: tw("everyDay") }),
    [tw],
  );
  const [shortened] = useState(() => (initial ? oldAutoName(initial.name, words) : null));
  const [v, setV] = useState<BatchDraft>(() =>
    initial ? { ...initial, name: shortened ?? initial.name } : { name: "", days: [], start: "", end: "", age_band: "", capacity: null, fee: null, cycle: "monthly" },
  );
  const [style, setStyle] = useState<string | null>(null);
  const [nameTouched, setNameTouched] = useState(initial !== null);
  const [problem, setProblem] = useState<string | null>(null);
  const [pending, start] = useTransition();
  // null = never opened (sheet code not loaded yet).
  const [over, setOver] = useState<{ live: number; capacity: number; open: boolean } | null>(null);

  const update = (patch: Partial<BatchDraft>, nextStyle: string | null = style) => {
    setProblem(null);
    setV((cur) => {
      const next = { ...cur, ...patch };
      if (!nameTouched) next.name = suggestName(nextStyle ?? fallbackStyle);
      return next;
    });
  };
  const toggleDay = (d: number) => update({ days: v.days.includes(d) ? v.days.filter((x) => x !== d) : [...v.days, d].sort((a, b) => a - b) });
  const sameDays = (a: readonly number[]) => a.length === v.days.length && a.every((d) => v.days.includes(d));
  const pickStart = (s: string) => update({ start: s, end: !v.end || v.end <= s ? plusHour(s) : v.end });

  const save = (allowOver = false) => {
    const p = batchProblem(v);
    if (p) return setProblem(t(`problem.${p}`));
    start(async () => {
      const r = await saveBatch(id, { ...v, name: v.name.trim() }, allowOver);
      if (!r.ok && r.problem === "over") return setOver({ live: r.live, capacity: r.capacity, open: true });
      if (!r.ok) return setProblem(t(r.problem === "invalid" ? "problem.name" : r.problem === "too_many" ? "problem.too_many" : "problem.failed"));
      setOver(null);
      void notify(r.reset > 0 ? `${t("saved")}. ${t("daysReset", { n: r.reset })}` : t("saved"), r.reset > 0 ? { duration: 8000 } : {});
      router.push(`/host/batches/${r.id}`);
      router.refresh();
    });
  };

  const numberField = (value: number | null, set: (n: number | null) => void, label: string, max: number, testId: string) => (
    <div className="mt-2">
      <label htmlFor={`${ids}-${testId}`} className="mb-1 block text-small font-semibold text-ink-2">{label}</label>
      <input
        id={`${ids}-${testId}`}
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
    <div className="space-y-6">
      <section>
        <h2 className="mb-2 text-body font-semibold text-ink">{t("styleTitle")}</h2>
        <div className="flex flex-wrap gap-2">
          {styles.map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={style === s}
              onClick={() => {
                setStyle(s);
                update({}, s);
              }}
              className={style === s ? chip(true) : example}
            >
              {style === s ? <Check className="size-4 shrink-0" aria-hidden /> : <Plus className="size-4 shrink-0" aria-hidden />}
              <span className="break-words">{s}</span>
            </button>
          ))}
        </div>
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
            <button key={s.key} type="button" aria-pressed={sameDays(s.days)} onClick={() => update({ days: [...s.days] })} className={cn(chip(sameDays(s.days)), "text-small")}>
              {tw(s.key)}
            </button>
          ))}
        </div>
      </section>

      <section>
        <h2 className="mb-2 text-body font-semibold text-ink">{t("timeTitle")}</h2>
        <div className="flex flex-wrap gap-2">
          {START_CHIPS.map((s) => (
            <button key={s} type="button" aria-pressed={v.start === s} onClick={() => pickStart(s)} className={chip(v.start === s)}>
              {timeRange(s)}
            </button>
          ))}
        </div>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <div>
            <label htmlFor={`${ids}-from`} className="mb-1 block text-small font-semibold text-ink-2">{t("fromLabel")}</label>
            <select id={`${ids}-from`} value={v.start} onChange={(e) => e.target.value && pickStart(e.target.value)} className={input}>
              <option value="">—</option>
              {TIME_OPTIONS.map((o) => (
                <option key={o} value={o}>{timeRange(o)}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor={`${ids}-to`} className="mb-1 block text-small font-semibold text-ink-2">{t("toLabel")}</label>
            <select id={`${ids}-to`} value={v.end} disabled={!v.start} onChange={(e) => update({ end: e.target.value })} className={cn(input, "disabled:opacity-50")}>
              <option value="">—</option>
              {TIME_OPTIONS.filter((o) => !v.start || o > v.start).map((o) => (
                <option key={o} value={o}>{timeRange(o)}</option>
              ))}
            </select>
          </div>
        </div>
      </section>

      <section>
        <h2 className="mb-2 text-body font-semibold text-ink">{t("ageTitle")}</h2>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t("ageTitle")}>
          {AGE_BANDS.map((a) => (
            <button key={a} type="button" role="radio" aria-checked={v.age_band === a} onClick={() => update({ age_band: a })} className={chip(v.age_band === a)}>
              {a === "adults" ? t("adults") : a.replace("-", "–")}
            </button>
          ))}
        </div>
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
        <h3 className="mt-4 mb-2 text-body font-semibold text-ink">{t("cycleTitle")}</h3>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t("cycleTitle")}>
          {FEE_CYCLES.map((c) => (
            <button key={c} type="button" role="radio" aria-checked={v.cycle === c} onClick={() => update({ cycle: c })} className={chip(v.cycle === c)}>
              {t(`cycle.${c}`)}
            </button>
          ))}
        </div>
      </section>

      <section>
        <label htmlFor={`${ids}-name`} className="mb-1 block text-body font-semibold text-ink">{t("nameTitle")}</label>
        <input
          id={`${ids}-name`}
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
        <p className="mt-1 text-small text-ink-3" data-testid="name-hint">{shortened ? t("nameShortened") : t("nameHint")}</p>
      </section>

      {problem && (
        <p role="alert" className="rounded-card bg-surface p-4 text-body text-danger shadow-card">
          {problem}
        </p>
      )}
      <Button type="button" onClick={() => save()} disabled={pending} aria-busy={pending} data-testid="save-batch">
        {pending ? t("saving") : t("save")}
      </Button>
      {over !== null && (
        <ConfirmSheet
          open={over.open}
          onOpenChange={(o) => setOver({ ...over, open: o })}
          title={t("dayOverTitle")}
          body={t("dayOverBody", { live: over.live, capacity: over.capacity })}
          confirm={t("overYes")}
          cancel={t("cancel")}
          pending={pending}
          onConfirm={() => save(true)}
        />
      )}
    </div>
  );
}
