"use client";

import { MessageCircle, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useId, useMemo, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/i18n/config";
import { dayDate } from "@/lib/attendance/format";
import { addDays, weekday, type IsoDate } from "@/lib/attendance/rules";
import { TIME_OPTIONS, timeRange } from "@/lib/host/timings";
import { timeOnDay, type DayTimes } from "@/lib/roster/format";
import { plusHour } from "@/lib/roster/batch-name";
import { notify } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { cancelOnce, changeTimeOnce, removeCancel, removeExtraClass, removeSecondClass, removeTimeChange } from "../../actions";

const chip = (on: boolean) =>
  cn(
    "pressable inline-flex min-h-11 items-center justify-center gap-1.5 rounded-chip border-[1.5px] px-3 text-body font-semibold",
    on ? "border-brand bg-brand-tint text-brand" : "border-ink-3/40 bg-surface text-ink",
  );
const input = "min-h-[52px] w-full rounded-chip border-[1.5px] border-ink-3/40 bg-surface px-3 text-body text-ink outline-none focus:border-brand";
const outline = "pressable inline-flex min-h-11 items-center justify-center gap-2 rounded-card border-[1.5px] border-brand bg-surface px-3 py-2 text-body font-semibold text-brand";

type Change = { date: string; dateText: string; time: string };
/** S8: a cancelled date (time = ""). S10b: an extra class (its id). */
type Item = Change & { cancelled?: boolean; extra?: string; /** S13c: a second class (its id). */ slot?: string };

/** The next class dates, as tap-to-pick chips (DESIGN §8: examples, not blank fields). */
function nextClassDates(days: number[], today: IsoDate, last: IsoDate, n: number): IsoDate[] {
  const out: IsoDate[] = [];
  for (let d = today; d <= last && out.length < n; d = addDays(d, 1)) if (days.includes(weekday(d))) out.push(d);
  return out;
}

/**
 * S6d one-date time change · S8 "Cancel one day" (mode="cancel"). Saving goes to Message step 2 with the class and
 * the text filled in (the S6d "Tell parents" card is replaced). "Coming up" lists both, each with Remove.
 */
export function TimeChange({
  batch,
  today,
  last,
  changes,
  extraDates = [],
  mode = "time",
  locale,
}: {
  batch: { id: string; name: string; days: number[]; start: string; end: string; dayTimes: DayTimes | null };
  today: IsoDate;
  last: IsoDate;
  changes: Item[];
  /** S10b: extra-class dates; in "cancel" mode they can be picked (cancelling removes the extra class). */
  extraDates?: IsoDate[];
  mode?: "time" | "cancel";
  locale: Locale;
}) {
  const t = useTranslations("classTime");
  const tr = useTranslations("roster");
  const router = useRouter();
  const ids = useId();
  const extraOk = mode === "cancel" ? extraDates : [];
  const chips = useMemo(
    () => [...new Set([...nextClassDates(batch.days, today, last, 6), ...extraOk])].sort().slice(0, 6),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- extraOk follows extraDates + mode
    [batch.days, today, last, extraDates, mode],
  );
  const usual = (d: IsoDate): [string, string] => timeOnDay(weekday(d), batch.start, batch.end, batch.dayTimes);
  const [date, setDate] = useState<IsoDate>("");
  const [[from, to], setTimes] = useState<[string, string]>(["", ""]);
  const [problem, setProblem] = useState<string | null>(null);
  /** After a Remove: Message step 2 with "back on" text — sent only if the host taps Send there. */
  const [tell, setTell] = useState<string | null>(null);
  const toMessage = (q: Record<string, string>) => `/host/message?${new URLSearchParams({ batch: batch.id, ...q }).toString()}`;
  const [pending, start] = useTransition();

  const pickDate = (d: IsoDate) => {
    setProblem(null);
    setTell(null);
    if (!d) return setDate("");
    if (d < today || d > last) return setProblem(t("problem.range"));
    if (!batch.days.includes(weekday(d)) && !extraOk.includes(d)) return setProblem(t("problem.notClassDay"));
    setDate(d);
    setTimes(usual(d));
  };
  const pickFrom = (s: string) => setTimes(([, e]) => [s, !e || e <= s ? plusHour(s) : e]);

  const save = () => {
    if (!date) return setProblem(t("problem.pickDate"));
    if (mode === "cancel") {
      return start(async () => {
        const r = await cancelOnce(batch.id, date);
        if (!r.ok) return setProblem(t(r.problem === "invalid" ? "problem.notClassDay" : r.problem === "marked" ? "problem.marked" : "problem.failed"));
        // S13c: only the normal class is off. The message to the whole batch never mentions a chosen-students class.
        const still = r.still ?? [];
        const all = still.find((s) => !s.picked);
        void notify(still[0] ? t("stillOn", { time: still.map((s) => timeRange(s.start, s.end)).join(", ") }) : r.extraRemoved ? t("extraRemoved") : t("cancelSaved"));
        router.push(toMessage({ kind: "cancel", date, ...(all ? { still: `${all.start}-${all.end}` } : {}) }));
      });
    }
    if (!from || !to || to <= from) return setProblem(t("problem.times"));
    start(async () => {
      const r = await changeTimeOnce(batch.id, date, from, to);
      if (!r.ok) return setProblem(t(r.problem === "invalid" ? "problem.notClassDay" : "problem.failed"));
      void notify(r.removed ? t("backToUsual") : t("saved"));
      router.push(r.removed ? toMessage({ kind: "time", date, back: "1" }) : toMessage({ kind: "time", date, start: from, end: to }));
    });
  };

  const remove = (c: Item) =>
    start(async () => {
      if (c.slot) {
        const x = await removeSecondClass(batch.id, c.slot);
        if (!x.ok) return void notify(x.problem === "marked" ? t("problem.marked") : t("problem.failed"));
        void notify(t("extraRemoved"));
        // Only the parents who had it: the chosen students', or the whole batch.
        setTell(toMessage({ kind: "custom", off: "1", date: x.date, start: x.start, end: x.end, ...(x.to ? { to: x.to.join(",") } : {}) }));
        return router.refresh();
      }
      if (c.extra) {
        // S10b: removing an extra class = parents may need "cancelled" (refused once anyone is marked that day).
        const x = await removeExtraClass(batch.id, c.extra);
        if (!x.ok) return void notify(x.problem === "marked" ? t("problem.marked") : t("problem.failed"));
        void notify(t("extraRemoved"));
        setTell(toMessage({ kind: "cancel", date: c.date }));
        return router.refresh();
      }
      const r = c.cancelled ? await removeCancel(batch.id, c.date) : await removeTimeChange(batch.id, c.date);
      if (!r.ok) return void notify(t("problem.failed"));
      void notify(c.cancelled ? t("cancelRemoved") : t("removed"));
      setTell(toMessage(c.cancelled ? { kind: "custom", date: c.date, on: "1" } : { kind: "time", date: c.date, back: "1" }));
      router.refresh();
    });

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

      {date && mode === "time" && (
        <section>
          <h2 className="mb-1 text-body font-semibold text-ink">{t("newTime")}</h2>
          <p className="mb-2 text-small text-ink-3" data-testid="time-usual">{t("usually", { time: timeRange(...usual(date)) })}</p>
          <div className="time-pair">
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
        {pending ? tr("saving") : mode === "cancel" ? (date ? t("cancelSave", { date: dayDate(date, locale) }) : t("cancelSaveNoDate")) : t("save")}
      </Button>

      {tell && (
        <a href={tell} className={cn(outline, "w-full")} data-testid="time-tell-after-remove">
          <MessageCircle className="size-4" aria-hidden />
          {t("tellAfterRemove")}
        </a>
      )}

      <section>
        <h2 className="mb-2 text-body font-semibold text-ink">{t("upcoming")}</h2>
        {changes.length === 0 ? (
          <p className="text-body text-ink-3" data-testid="time-none">{t("none")}</p>
        ) : (
          <ul className="space-y-2" data-testid="time-list">
            {changes.map((c) => (
              <li key={c.slot ?? `${c.date}${c.cancelled ? "x" : c.extra ? "e" : ""}`} className="flex items-center gap-3 rounded-card bg-surface p-3 shadow-card" data-testid="time-item" data-cancelled={c.cancelled ? "1" : "0"} data-extra={c.extra ? "1" : "0"} data-slot={c.slot ? "1" : "0"}>
                <span className="min-w-0 flex-1">
                  <span className="block text-body font-semibold text-ink">{c.dateText}</span>
                  <span className={cn("block text-small", c.cancelled ? "font-semibold text-danger" : "text-ink-2")}>{c.cancelled ? t("cancelledWord") : c.time}</span>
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
