"use client";

import { Check, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useId, useMemo, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import type { BusinessType } from "@/lib/onboarding/catalog";
import { cleanTimings, labelsFrom, NOTE_MAX, TIME_OPTIONS, TIMING_EXAMPLES, timeRange, timingsLine, timingsValid, type Timings } from "@/lib/host/timings";
import { notify } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { saveTimings } from "../actions";

const chip = (on: boolean) =>
  cn(
    "pressable inline-flex min-h-11 items-center justify-center gap-1.5 rounded-chip border-[1.5px] px-3 text-body font-semibold",
    on ? "border-brand bg-brand-tint text-brand" : "border-ink-3/40 bg-surface text-ink",
  );

const SHORTCUTS = [
  { key: "weekdays", days: [1, 2, 3, 4, 5] },
  { key: "weekends", days: [6, 7] },
  { key: "everyDay", days: [1, 2, 3, 4, 5, 6, 7] },
] as const;

/** Templates first (tap → the whole form fills in), then chips and two time pickers. No typing needed. */
export function WhenForm({ type, initial }: { type: BusinessType; initial: Timings | null }) {
  const t = useTranslations("when");
  const tp = useTranslations("page");
  const tx = useTranslations("content");
  const router = useRouter();
  const ids = useId();
  const labels = useMemo(() => labelsFrom((k, v) => t(k as never, v as never)), [t]);
  const [v, setV] = useState<Timings>(initial ?? { mode: "times", days: [] });
  const [problem, setProblem] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const update = (patch: Partial<Timings>) => {
    setProblem(null);
    setV((cur) => ({ ...cur, ...patch }));
  };
  const toggleDay = (d: number) => update({ days: v.days.includes(d) ? v.days.filter((x) => x !== d) : [...v.days, d] });
  const sameDays = (a: readonly number[]) => a.length === v.days.length && a.every((d) => v.days.includes(d));
  const clean = cleanTimings(v);
  const line = timingsValid(clean) ? timingsLine(clean, labels) : "";
  const time12 = (hm: string) => timeRange(hm);

  const save = () => {
    if (!timingsValid(clean)) return setProblem(clean.note && clean.note.length > NOTE_MAX ? t("long", { max: NOTE_MAX }) : t("needPick"));
    start(async () => {
      const r = await saveTimings(clean);
      if (!r.ok) return setProblem(r.problem === "content" ? tx(r.content.kind, { word: r.content.word }) : r.problem === "empty" ? t("needPick") : tp("failed"));
      void notify(tp("saved"));
      router.push("/host");
      router.refresh();
    });
  };

  return (
    <div className="space-y-6">
      <section>
        <h2 className="mb-2 text-small font-semibold text-ink-3">{t("examplesTitle")}</h2>
        <div className="flex flex-wrap gap-2">
          {TIMING_EXAMPLES[type].map((ex) => {
            const text = timingsLine(ex, labels);
            return (
              <button
                key={text}
                type="button"
                onClick={() => {
                  setProblem(null);
                  setV({ ...ex, days: [...ex.days] });
                }}
                className="pressable inline-flex min-h-11 max-w-full items-center gap-1.5 rounded-chip border border-brand/30 bg-brand-tint px-3 py-2 text-left text-small font-medium text-brand"
              >
                <Plus className="size-4 shrink-0" aria-hidden />
                <span className="break-words">{text}</span>
              </button>
            );
          })}
        </div>
      </section>

      <section>
        <h2 className="mb-2 text-body font-semibold text-ink">{t("modeTitle")}</h2>
        <div className="grid gap-2" role="radiogroup" aria-label={t("modeTitle")}>
          {(["times", "appointment", "message"] as const).map((m) => (
            <button key={m} type="button" role="radio" aria-checked={v.mode === m} onClick={() => update({ mode: m })} className={cn(chip(v.mode === m), "justify-start text-left")}>
              {v.mode === m && <Check className="chip-pop size-4 shrink-0" aria-hidden />}
              <span className="break-words">{m === "times" ? t("modeTimes") : t(m)}</span>
            </button>
          ))}
        </div>
      </section>

      {v.mode !== "message" && (
        <section>
          <h2 className="mb-2 text-body font-semibold text-ink">{t("daysTitle")}</h2>
          <div className="grid grid-cols-4 gap-2" role="group" aria-label={t("daysTitle")}>
            {[1, 2, 3, 4, 5, 6, 7].map((d) => (
              <button key={d} type="button" aria-pressed={v.days.includes(d)} onClick={() => toggleDay(d)} className={chip(v.days.includes(d))}>
                {t(`d${d}` as "d1")}
              </button>
            ))}
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            {SHORTCUTS.map((s) => (
              <button key={s.key} type="button" aria-pressed={sameDays(s.days)} onClick={() => update({ days: [...s.days] })} className={cn(chip(sameDays(s.days)), "text-small")}>
                {t(s.key)}
              </button>
            ))}
          </div>
        </section>
      )}

      {v.mode !== "message" && (
        <section>
          <h2 className="mb-2 text-body font-semibold text-ink">{t("timeTitle")}</h2>
          <div className="time-pair">
            <div>
              <label htmlFor={`${ids}-from`} className="mb-1 block text-small font-semibold text-ink-2">{t("fromLabel")}</label>
              <select
                id={`${ids}-from`}
                value={v.start ?? ""}
                onChange={(e) => update({ start: e.target.value || undefined, end: v.end && e.target.value && v.end > e.target.value ? v.end : undefined })}
                className="min-h-[52px] w-full rounded-chip border-[1.5px] border-ink-3/40 bg-surface px-3 text-body text-ink"
              >
                <option value="">{t("noTime")}</option>
                {TIME_OPTIONS.map((o) => (
                  <option key={o} value={o}>{time12(o)}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor={`${ids}-to`} className="mb-1 block text-small font-semibold text-ink-2">{t("toLabel")}</label>
              <select
                id={`${ids}-to`}
                value={v.end ?? ""}
                disabled={!v.start}
                onChange={(e) => update({ end: e.target.value || undefined })}
                className="min-h-[52px] w-full rounded-chip border-[1.5px] border-ink-3/40 bg-surface px-3 text-body text-ink disabled:opacity-50"
              >
                <option value="">{t("noEnd")}</option>
                {TIME_OPTIONS.filter((o) => !v.start || o > v.start).map((o) => (
                  <option key={o} value={o}>{time12(o)}</option>
                ))}
              </select>
            </div>
          </div>
        </section>
      )}

      <section>
        <h2 className="mb-2 text-body font-semibold text-ink">{t("noteTitle")}</h2>
        <div className="mb-2 flex flex-wrap gap-2">
          {(["s1", "s2", "s3", "s4"] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => update({ note: t(`noteExamples.${k}`) })}
              className="pressable inline-flex min-h-11 items-center gap-1.5 rounded-chip border border-brand/30 bg-brand-tint px-3 py-2 text-left text-small font-medium text-brand"
            >
              <Plus className="size-4 shrink-0" aria-hidden />
              {t(`noteExamples.${k}`)}
            </button>
          ))}
        </div>
        <label htmlFor={`${ids}-note`} className="sr-only">{t("noteLabel")}</label>
        <input
          id={`${ids}-note`}
          value={v.note ?? ""}
          maxLength={NOTE_MAX}
          autoComplete="off"
          onChange={(e) => update({ note: e.target.value })}
          className="min-h-[52px] w-full rounded-chip border-[1.5px] border-ink-3/40 bg-surface px-3 text-body text-ink outline-none focus:border-brand"
        />
        <p className="mt-1 text-small text-ink-3">{t("noteHint", { count: String((v.note ?? "").length), max: String(NOTE_MAX) })}</p>
      </section>

      <section className="rounded-card bg-surface p-4 shadow-card" aria-live="polite" data-testid="when-preview">
        <p className="text-small font-semibold text-ink-3">{t("preview")}</p>
        <p className={cn("mt-1 break-words", line ? "text-body-strong text-ink" : "text-body text-ink-3")}>{line || t("previewEmpty")}</p>
      </section>

      {problem && (
        <p role="alert" className="rounded-card bg-surface p-4 text-body text-danger shadow-card">
          {problem}
        </p>
      )}
      <Button type="button" onClick={save} disabled={pending} aria-busy={pending}>
        {pending ? tp("saving") : tp("save")}
      </Button>
    </div>
  );
}
