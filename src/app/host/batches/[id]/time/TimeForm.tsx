"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { DayChips, Pick } from "@/components/aangan/PickChips";
import type { Locale } from "@/i18n/config";
import { dayDate } from "@/lib/attendance/format";
import { weekday, type IsoDate } from "@/lib/attendance/rules";
import { timeRange } from "@/lib/host/time-range";
import type { Recipient } from "@/lib/message/compose";
import { readyText, type Times } from "@/lib/message/ready";
import type { DayClass, Moved } from "../../../message/load";
import { TellForm, useTell } from "../../../message/TellForm";
import type { TellProblem } from "../../../message/tell";
import { same, TimePick } from "../../../message/TimePick";
import { Ready } from "../../../message/words";

/** One weekday: what this week has, and what every week has from the Monday on. */
export type WeekDay = { d: number; name: string; now: Times; soon: Times };

const min = (hm: string) => Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3));
const hm = (n: number) => `${String(Math.floor(n / 60)).padStart(2, "0")}:${String(n % 60).padStart(2, "0")}`;
/** The usual start, an hour or a half earlier and up to two hours later, as long as the usual class; 6 AM to 10 PM. */
function around([s, e]: Times): Times[] {
  const long = min(e) - min(s);
  return [-60, -30, 30, 60, 90, 120].flatMap((x): Times[] => {
    const a = min(s) + x;
    return a >= 360 && a + long <= 1320 ? [[hm(a), hm(a + long)]] : [];
  });
}

/**
 * R2b (part 2) · Change time: only one day, or every week from next Monday on. The next class day is chosen; a time and
 * one button. "Only this day" never touches the weekly time, "Every week" never touches this week.
 */
export function TimeForm({ nonce, page, batch, on, week, days, split, from, kept, today, last, locale, start }: {
  nonce: string;
  page: { id: string; name: string };
  batch: { id: string; name: string; people: Recipient[] };
  on: Record<IsoDate, DayClass>;
  week: WeekDay[];
  /** "Tue, Thu": every class day, for the message. */
  days: string;
  /** Different times on different days: she says which day. */
  split: boolean;
  from: IsoDate;
  /** One-day times from that Monday on; they stay. */
  kept: Moved[];
  today: IsoDate;
  last: IsoDate;
  locale: Locale;
  start?: IsoDate;
}) {
  const t = useTranslations("classTime");
  const tt = useTranslations("tell");
  const tm = useTranslations("message");
  const state = useTell();
  const [scope, setScope] = useState<"day" | "week">(state.kept?.say === "week" ? "week" : "day");
  const [picked, setPicked] = useState<IsoDate | undefined>(start);
  const [dow, setDow] = useState(split ? 0 : -1);
  const [chosen, setChosen] = useState<{ key: string; time: Times } | null>(null);

  // An extra class has its own time: it is taken off and added again, not moved.
  const dates = Object.keys(on).filter((d) => !on[d]!.x);
  const date = picked ?? dates[0] ?? "";
  const far = date !== "" && (date < today || date > last);
  const weekly = scope === "week";
  const theDay = week.find((w) => w.d === dow) ?? week[0]!;
  const day = on[date];
  // What it is without a new choice: that day's own time, or the weekly one.
  const nowTime = weekly ? theDay.soon : day?.t;
  const usual = weekly ? theDay.soon : day?.usual;
  const fits = weekly ? dow !== 0 : !!day && !day.x;
  const key = `${scope} ${dow} ${usual?.join()} ${nowTime?.join()}`;
  const time = chosen?.key === key ? chosen.time : null;
  const touched = weekly && dow > 0 ? [theDay] : week;
  const stays = !!time && touched.every((w) => same(w.now, time));

  const label = (x: Times) => timeRange(x[0]);
  const options = !fits || !usual
    ? []
    : [
        ...(same(nowTime, usual) ? [] : [{ t: usual, label: `${t("usualChip")} · ${label(usual)}` }]),
        ...around(usual).filter((x) => !same(x, nowTime)).map((x) => ({ t: x, label: label(x) })),
      ];
  const facts = { batch: batch.name, page: page.name };
  const text = !time
    ? null
    : weekly
      ? readyText(tm, locale, "week", { ...facts, from, when: `${dow > 0 ? theDay.name : days} · ${timeRange(...time)}`, stays })
      : readyText(tm, locale, "day", { ...facts, date, time, usual });

  const check = (): TellProblem | null => (weekly && dow === 0 ? "pickDay" : !weekly && !date ? "noDay" : !weekly && far ? "range" : !fits ? "notClassDay" : !time ? "pickTime" : time[1] <= time[0] ? "times" : same(time, nowTime) ? "same" : null);

  return (
    <TellForm state={state} nonce={nonce} page={page.id} to={batch.people} locale={locale} verb="save" check={check} testId="time-form">
      <input type="hidden" name="batch" value={batch.id} />
      <fieldset className="min-w-0">
        <legend className="mb-1.5 text-body font-semibold text-ink">{t("scope")}</legend>
        <div className="flex gap-1 rounded-card bg-brand-tint p-1" data-testid="time-scope">
          <Pick
            name="say"
            value={scope}
            options={(["day", "week"] as const).map((v) => ({ v, label: t(v === "day" ? "scopeDay" : "scopeWeek") }))}
            onPick={(v) => setScope(v as "day" | "week")}
            look="pressable relative flex min-h-12 min-w-0 flex-1 cursor-pointer items-center justify-center rounded-chip px-2 text-center text-body font-bold text-ink-2 has-[:checked]:bg-surface has-[:checked]:text-ink has-[:checked]:shadow-lead has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand/40"
            testId="time-scope-pick"
          />
        </div>
        <p className="mt-2 text-small break-words text-ink-2" data-testid="time-scope-note">{weekly ? t("weekNote", { date: dayDate(from, locale) }) : t("intro")}</p>
      </fieldset>

      {weekly ? (
        split && (
          <fieldset className="min-w-0">
            <legend className="mb-1.5 text-body font-semibold text-ink">{t("weekDay")}</legend>
            <div className="flex flex-wrap gap-2">
              <Pick name="day" value={dow > 0 ? String(dow) : "none"} options={week.map((w) => ({ v: String(w.d), label: `${w.name} · ${timeRange(...w.soon)}` }))} onPick={(v) => setDow(Number(v))} testId="time-weekday" />
            </div>
          </fieldset>
        )
      ) : (
        <DayChips label={t("whichDay")} days={dates.slice(0, 3).map((d) => ({ d, label: d === today ? tt("today", { date: dayDate(d, locale) }) : dayDate(d, locale) }))} value={date} min={today} max={last} onDay={setPicked} />
      )}

      {fits && usual && nowTime ? (
        <div>
          <TimePick key={key} label={t("newStart")} options={options} value={null} from={nowTime} onTime={(x) => setChosen({ key, time: x })} />
          {!weekly && (
            <p className="mt-2 text-small break-words text-ink-2" data-testid="time-usual">
              {same(nowTime, usual) ? t("usually", { time: timeRange(...usual) }) : `${t("thatDay", { time: timeRange(...nowTime) })} · ${t("usually", { time: timeRange(...usual) })}`}
            </p>
          )}
          {weekly &&
            kept.filter((k) => touched.some((w) => w.d === weekday(k.date))).map((k) => (
              <p key={k.date} className="mt-2 text-small break-words text-ink-2" data-testid="time-kept">{t("kept", { date: dayDate(k.date, locale), time: timeRange(k.start, k.end) })}</p>
            ))}
        </div>
      ) : (
        !weekly && date && <p className="rounded-chip bg-wait px-3 py-2 text-body font-semibold break-words text-warn-ink" data-testid="time-no-class">{t(far ? "problem.range" : "problem.notClassDay")}</p>
      )}

      {text && <Ready key={`${scope}${key}`} text={text} />}
    </TellForm>
  );
}
