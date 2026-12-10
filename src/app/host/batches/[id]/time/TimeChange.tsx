"use client";

import { Check, Copy, MessageCircle, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useId, useMemo, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/i18n/config";
import { whatsappMessaging } from "@/lib/adapters/messaging";
import { dayDate } from "@/lib/attendance/format";
import { addDays, weekday, type IsoDate } from "@/lib/attendance/rules";
import { TIME_OPTIONS, timeRange } from "@/lib/host/timings";
import { timeOnDay, type DayTimes } from "@/lib/roster/format";
import { plusHour } from "@/lib/roster/batch-name";
import { notify } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { changeTimeOnce, removeTimeChange } from "../../actions";

const chip = (on: boolean) =>
  cn(
    "pressable inline-flex min-h-11 items-center justify-center gap-1.5 rounded-chip border-[1.5px] px-3 text-body font-semibold",
    on ? "border-brand bg-brand text-white" : "border-ink-3/40 bg-surface text-ink",
  );
const input = "min-h-[52px] w-full rounded-chip border-[1.5px] border-ink-3/40 bg-surface px-3 text-body text-ink outline-none focus:border-brand";
const outline = "pressable inline-flex min-h-11 items-center justify-center gap-2 rounded-card border-[1.5px] border-brand bg-surface px-3 py-2 text-body font-semibold text-brand";

type Change = { date: string; dateText: string; time: string };
type Sent = { text: string };

/** The next class dates, as tap-to-pick chips (DESIGN §8: examples, not blank fields). */
function nextClassDates(days: number[], today: IsoDate, last: IsoDate, n: number): IsoDate[] {
  const out: IsoDate[] = [];
  for (let d = today; d <= last && out.length < n; d = addDays(d, 1)) if (days.includes(weekday(d))) out.push(d);
  return out;
}

export function TimeChange({
  batch,
  page,
  today,
  last,
  changes,
  locale,
}: {
  batch: { id: string; name: string; days: number[]; start: string; end: string; dayTimes: DayTimes | null };
  page: string;
  today: IsoDate;
  last: IsoDate;
  changes: Change[];
  locale: Locale;
}) {
  const t = useTranslations("classTime");
  const tr = useTranslations("roster");
  const router = useRouter();
  const ids = useId();
  const chips = useMemo(() => nextClassDates(batch.days, today, last, 6), [batch.days, today, last]);
  const usual = (d: IsoDate): [string, string] => timeOnDay(weekday(d), batch.start, batch.end, batch.dayTimes);
  const [date, setDate] = useState<IsoDate>("");
  const [[from, to], setTimes] = useState<[string, string]>(["", ""]);
  const [problem, setProblem] = useState<string | null>(null);
  const [sent, setSent] = useState<Sent | null>(null);
  const [pending, start] = useTransition();

  const pickDate = (d: IsoDate) => {
    setProblem(null);
    setSent(null);
    if (!d) return setDate("");
    if (d < today || d > last) return setProblem(t("problem.range"));
    if (!batch.days.includes(weekday(d))) return setProblem(t("problem.notClassDay"));
    setDate(d);
    setTimes(usual(d));
  };
  const pickFrom = (s: string) => setTimes(([, e]) => [s, !e || e <= s ? plusHour(s) : e]);

  const message = (d: IsoDate, s: string, e: string, back: boolean) => {
    const [us, ue] = usual(d);
    return back
      ? t("waBack", { batch: batch.name, date: dayDate(d, locale), time: timeRange(us, ue), page })
      : t("wa", { batch: batch.name, date: dayDate(d, locale), time: timeRange(s, e), usual: timeRange(us, ue), page });
  };

  const save = () => {
    if (!date) return setProblem(t("problem.pickDate"));
    if (!from || !to || to <= from) return setProblem(t("problem.times"));
    start(async () => {
      const r = await changeTimeOnce(batch.id, date, from, to);
      if (!r.ok) return setProblem(t(r.problem === "invalid" ? "problem.notClassDay" : "problem.failed"));
      void notify(r.removed ? t("backToUsual") : t("saved"));
      setSent({ text: message(date, from, to, r.removed) });
      router.refresh();
    });
  };

  const remove = (c: Change) =>
    start(async () => {
      const r = await removeTimeChange(batch.id, c.date);
      if (!r.ok) return void notify(t("problem.failed"));
      void notify(t("removed"));
      setSent({ text: message(c.date, "", "", true) });
      router.refresh();
    });

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      void notify(tr("copied"));
    } catch {
      void notify(t("problem.copy"));
    }
  };

  return (
    <div className="space-y-6">
      <section>
        <h2 className="mb-2 text-body font-semibold text-ink">{t("whichDay")}</h2>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t("whichDay")}>
          {chips.map((d) => (
            <button key={d} type="button" role="radio" aria-checked={date === d} onClick={() => pickDate(d)} className={chip(date === d)} data-testid="time-date-chip">
              {dayDate(d, locale)}
            </button>
          ))}
        </div>
        <label htmlFor={`${ids}-date`} className="mt-3 mb-1 block text-small font-semibold text-ink-2">{t("otherDate")}</label>
        <input
          id={`${ids}-date`}
          type="date"
          min={today}
          max={last}
          value={date}
          onChange={(e) => pickDate(e.target.value)}
          className={input}
          data-testid="time-date"
        />
      </section>

      {date && (
        <section>
          <h2 className="mb-1 text-body font-semibold text-ink">{t("newTime")}</h2>
          <p className="mb-2 text-small text-ink-3" data-testid="time-usual">{t("usually", { time: timeRange(...usual(date)) })}</p>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor={`${ids}-from`} className="mb-1 block text-small font-semibold text-ink-2">{tr("fromLabel")}</label>
              <select id={`${ids}-from`} value={from} onChange={(e) => e.target.value && pickFrom(e.target.value)} className={input} data-testid="time-from">
                {TIME_OPTIONS.map((o) => (
                  <option key={o} value={o}>{timeRange(o)}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor={`${ids}-to`} className="mb-1 block text-small font-semibold text-ink-2">{tr("toLabel")}</label>
              <select id={`${ids}-to`} value={to} onChange={(e) => setTimes(([s]) => [s, e.target.value])} className={input} data-testid="time-to">
                {TIME_OPTIONS.filter((o) => o > from).map((o) => (
                  <option key={o} value={o}>{timeRange(o)}</option>
                ))}
              </select>
            </div>
          </div>
        </section>
      )}

      {problem && (
        <p role="alert" className="rounded-card bg-surface p-4 text-body text-danger shadow-card" data-testid="time-problem">
          {problem}
        </p>
      )}
      <Button type="button" onClick={save} disabled={pending || !date} aria-busy={pending} data-testid="time-save">
        {pending ? tr("saving") : t("save")}
      </Button>

      {sent && (
        <section className="space-y-3 rounded-card bg-surface p-4 shadow-card" data-testid="time-tell">
          <h2 className="flex items-center gap-2 text-body font-semibold text-ink">
            <Check className="size-5 text-success" aria-hidden />
            {t("tellTitle")}
          </h2>
          <p className="whitespace-pre-line break-words rounded-chip bg-bg p-3 text-body text-ink" data-testid="time-tell-text">{sent.text}</p>
          <a
            href={whatsappMessaging.whatsappLink(sent.text)}
            target="_blank"
            rel="noopener noreferrer"
            className="pressable inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-card bg-whatsapp px-5 py-3 text-body font-semibold text-white shadow-card"
            data-testid="time-tell-wa"
          >
            <MessageCircle className="size-5" aria-hidden />
            {t("tellWa")}
          </a>
          <button type="button" onClick={() => void copy(sent.text)} className={cn(outline, "w-full")} data-testid="time-tell-copy">
            <Copy className="size-4" aria-hidden />
            {t("copy")}
          </button>
          <p className="text-small text-ink-3">{t("tellNote")}</p>
        </section>
      )}

      <section>
        <h2 className="mb-2 text-body font-semibold text-ink">{t("upcoming")}</h2>
        {changes.length === 0 ? (
          <p className="text-body text-ink-3" data-testid="time-none">{t("none")}</p>
        ) : (
          <ul className="space-y-2" data-testid="time-list">
            {changes.map((c) => (
              <li key={c.date} className="flex items-center gap-3 rounded-card bg-surface p-3 shadow-card" data-testid="time-item">
                <span className="min-w-0 flex-1">
                  <span className="block text-body font-semibold text-ink">{c.dateText}</span>
                  <span className="block text-small text-ink-2">{c.time}</span>
                </span>
                <button type="button" onClick={() => remove(c)} disabled={pending} className={outline} data-testid="time-remove" aria-label={t("removeLabel", { date: c.dateText })}>
                  <Trash2 className="size-4" aria-hidden />
                  {t("remove")}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
