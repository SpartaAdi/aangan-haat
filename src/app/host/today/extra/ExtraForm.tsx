"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { useState } from "react";
import { NewTag } from "@/components/aangan/NewTag";
import { DayChips, Pick } from "@/components/aangan/PickChips";
import { ToolOffer } from "@/components/aangan/tools/ToolOffer";
import type { Locale } from "@/i18n/config";
import { dayDate, weekdayName } from "@/lib/attendance/format";
import { addDays, weekday, type IsoDate } from "@/lib/attendance/rules";
import { nthKey } from "@/lib/attendance/nth";
import { timeRange } from "@/lib/host/time-range";
import type { Recipient } from "@/lib/message/compose";
import { readyText, type Times } from "@/lib/message/ready";
import { onTap } from "@/lib/on-tap";
import { TellForm, useTell } from "../../message/TellForm";
import type { TellProblem } from "../../message/tell";
import { TimePick } from "../../message/TimePick";
import { Ready } from "../../message/words";

const People = onTap(() => import("../../message/later").then((m) => m.People));

export type ExtraBatch = {
  id: string;
  name: string;
  page: { id: string; name: string };
  usual: Times;
  people: Recipient[];
  /** The days that can take one more class: how many it has already, and the time that suits. */
  open: Record<IsoDate, { n: number; t: Times }>;
};

/**
 * S10b · one class on one date; the weekly days never change. R2b (part 2): one step: the next free day and the usual
 * time are chosen, one button saves it and tells the parents.
 */
export function ExtraForm({ nonce, batches, first, start, second, offer, isNew, pages, today, last, farthest, locale }: {
  nonce: string;
  /** The chosen one first. */
  batches: ExtraBatch[];
  first: string;
  /** The day the address asked for. */
  start?: IsoDate;
  /** The tool is On: a second class on a day that has one, and classes for chosen students. */
  second: boolean;
  /** R4b: it is Off and may be offered, when she wants a day that has the class already. */
  offer: boolean;
  isNew: boolean;
  /** She has several class pages. */
  pages: boolean;
  today: IsoDate;
  last: IsoDate;
  farthest: IsoDate;
  locale: Locale;
}) {
  const t = useTranslations("extraClass");
  const ts = useTranslations("slot");
  const td = useTranslations("today");
  const tm = useTranslations("message");
  const te = useTranslations("extraTools");
  const state = useTell();
  const [id, setId] = useState(state.kept?.batch || first);
  const [picked, setPicked] = useState<IsoDate | undefined>(start);
  const [who, setWho] = useState<"all" | "some">("all");
  const [chosen, setChosen] = useState<string[]>([]);
  const [own, setOwn] = useState<{ key: string; time: Times } | null>(null);

  const batch = batches.find((b) => b.id === id) ?? batches[0]!;
  const days = Object.keys(batch.open).filter((d) => d <= last);
  // The next free day; with a class every day, tomorrow: today's hour may be over already.
  const date = picked ?? days.find((d) => d > today && !batch.open[d]!.n) ?? days.find((d) => d > today) ?? days[0] ?? "";
  const day = batch.open[date];
  const suits = day?.t ?? batch.usual;
  const key = `${batch.id} ${suits.join()}`;
  const time = own?.key === key ? own.time : suits;
  const some = second && who === "some";
  const people = some ? batch.people.filter((p) => chosen.includes(p.e)) : batch.people;

  const label = (d: IsoDate) => {
    const name = d === today ? t("todayChip", { date: dayDate(d, locale) }) : dayDate(d, locale);
    return batch.open[d]!.n ? t("dayNth", { day: name, nth: ts(nthKey(batch.open[d]!.n + 1)) }) : name;
  };
  const check = (): TellProblem | null => (!date ? "noDay" : date < today || date > farthest ? "range" : some && !chosen.length ? "pick" : time[1] <= time[0] ? "times" : null);

  return (
    <TellForm state={state} nonce={nonce} page={batch.page.id} say="extra" to={people} locale={locale} verb="save" check={check} none={some && batch.people.length ? t("problem.pick") : undefined} testId="extra-form">
      {second && <input type="hidden" name="second" value="1" />}
      {batches.length > 1 ? (
        <fieldset className="min-w-0">
          <legend className="mb-1.5 text-body font-semibold text-ink">{t("whichBatch")}</legend>
          <div className="snap-row -mx-4 flex items-center scroll-px-4 gap-2 overflow-x-auto px-4 py-0.5">
            <Pick
              row
              name="batch"
              value={batch.id}
              options={batches.map((b) => ({ v: b.id, label: b.name }))}
              onPick={(v) => {
                setId(v);
                setChosen([]);
                setPicked(undefined);
              }}
              testId="extra-batch"
            />
          </div>
          {pages && <p className="mt-1.5 text-small break-words text-ink-2" data-testid="extra-page">{batch.page.name}</p>}
        </fieldset>
      ) : (
        <p className="font-display text-h2 break-words text-ink" data-testid="extra-batch-name">
          <input type="hidden" name="batch" value={batch.id} />
          {batch.name}
        </p>
      )}

      {second && (
        <fieldset className="min-w-0">
          <legend className="mb-1.5 text-body font-semibold text-ink">
            {t("who")}
            {isNew && <NewTag className="ml-2">{te("new")}</NewTag>}
          </legend>
          <div className="flex flex-wrap gap-2" data-testid="extra-who">
            <Pick name="who" value={who} options={[{ v: "all", label: t("whoAll") }, { v: "some", label: t("whoSome") }]} onPick={(v) => setWho(v as "all" | "some")} testId="extra-who-pick" />
          </div>
          {some && (
            <div className="mt-3" data-testid="extra-people">
              <p className="text-body font-semibold text-ink">{t("tick")}</p>
              <p className="mb-1.5 text-small text-ink-2">{t("tickNote")}</p>
              <People people={batch.people} chosen={chosen} onChosen={setChosen} />
            </div>
          )}
        </fieldset>
      )}

      <div>
        <DayChips
          key={batch.id}
          label={t("whichDay")}
          days={days.map((d) => ({ d, label: label(d) }))}
          value={date}
          min={addDays(last, 1)}
          max={farthest}
          onDay={setPicked}
          later={{ label: t("laterDate"), note: t("laterHint", { date: dayDate(farthest, locale) }) }}
        />
        {!days.length && <p className="mt-2 text-body text-ink-2" data-testid="extra-no-days">{t("noDays")}</p>}
        {offer && !second && !day && (date ? date >= today && date <= farthest : true) && (
          <ToolOffer tool="second_class" from="extra" title={date ? te("ask.second_class.title", { date: dayDate(date, locale) }) : te("ask.second_class.every")} body={te("ask.second_class.body")} className="mt-3" />
        )}
        {days.some((d) => batch.open[d]!.n) && <p className="mt-2 text-small text-ink-2" data-testid="extra-second-hint">{t("secondHint")}</p>}
      </div>

      <div>
        <TimePick key={key} label={t("time")} options={[{ t: suits, label: timeRange(...suits) }]} value={suits} from={suits} onTime={(x) => setOwn({ key, time: x })} />
        {suits.join() !== batch.usual.join() && <p className="mt-2 text-small text-ink-2">{t("usually", { time: timeRange(...batch.usual) })}</p>}
      </div>

      {date && <Ready key={batch.id} text={readyText(tm, locale, "extra", { batch: batch.name, page: batch.page.name, date, time })} />}

      <Link href={`/host/batches/${batch.id}/edit?day=${weekday(date || today)}`} prefetch={false} className="pressable inline-flex min-h-11 items-center text-body font-semibold text-brand underline underline-offset-4" data-testid="extra-every-week">
        {td("everyWeekInstead", { day: weekdayName(date || today, locale) })}
      </Link>
    </TellForm>
  );
}
