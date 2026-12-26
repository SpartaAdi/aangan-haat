"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRef, useState, type ReactNode } from "react";
import { DayChips, Pick, pickChip } from "@/components/aangan/PickChips";
import { Segmented } from "@/components/aangan/Segmented";
import type { Locale } from "@/i18n/config";
import { dayDate } from "@/lib/attendance/format";
import { addDays, type IsoDate } from "@/lib/attendance/rules";
import { AHEAD_DAYS, charsLeft, holidayProblem, type Recipient } from "@/lib/message/compose";
import { readyText } from "@/lib/message/ready";
import { onTap } from "@/lib/on-tap";
import type { DayClass } from "./load";
import { TellForm, useTell } from "./TellForm";
import type { TellProblem } from "./tell";
import { Ready, Words } from "./words";

export type FlowBatch = { id: string; name: string; people: Recipient[]; on: Record<IsoDate, DayClass>; marked: boolean };
/** ★8: her last own message to a batch (batch "all" = to all of them), and the dates in it that are over. */
export type Last = { batch: string; body: string; old: { said: string; text: string }[] };
type Kind = "own" | "no" | "hol";
type Who = "all" | "some" | "one";
const ALL = "all";
const later = () => import("./later");
const HolidayDates = onTap(() => later().then((m) => m.HolidayDates));
const People = onTap(() => later().then((m) => m.People));

/**
 * R2b (part 2) · Message on one screen: to whom (the next batch is chosen), what to say, one button. "No class" and
 * "Holiday" change the class and tell the parents in the same step; "New time" and "Extra class" open their own screen
 * with this batch.
 */
export function MessageFlow({ nonce, page, batches, last, icons, kind: kind0, batch: batch0, date: date0, today, locale }: {
  nonce: string;
  page: { id: string; name: string };
  /** The chosen one first. */
  batches: FlowBatch[];
  last: Last[];
  /** Drawn by the server: as code here they would travel twice. */
  icons: Record<Kind | "time" | "extra" | "last", ReactNode>;
  kind: Kind;
  batch: string;
  date?: IsoDate;
  today: IsoDate;
  locale: Locale;
}) {
  const t = useTranslations("tell");
  const tm = useTranslations("message");
  const tc = useTranslations("classTime");
  const state = useTell();
  const kept = state.kept;
  const [kind, setKind] = useState<Kind>((kept?.say as Kind) ?? kind0);
  const [batchId, setBatch] = useState(kept?.batch || batch0);
  const [who, setWho] = useState<Who>("all");
  const [chosen, setChosen] = useState<string[]>([]);
  const [picked, setPicked] = useState<IsoDate | undefined>(date0);
  const [[from, to], setDates] = useState<[IsoDate, IsoDate]>(["", ""]);
  const [text, setText] = useState(kept?.text ?? "");
  const box = useRef<HTMLTextAreaElement>(null);

  const all = batchId === ALL && kind !== "no";
  const batch = batches.find((b) => b.id === batchId) ?? batches[0]!;
  const end = addDays(today, AHEAD_DAYS);
  const people = all ? batches.flatMap((b) => b.people) : kind === "own" && who !== "all" ? batch.people.filter((p) => chosen.includes(p.e)) : batch.people;
  const facts = { batch: batch.name, page: page.name };

  // No class: her next three class days. Today's is no choice any more once someone is marked.
  const days = Object.keys(batch.on);
  const chips = days.slice(0, 3).map((d) => ({ d, label: d === today ? t("today", { date: dayDate(d, locale) }) : dayDate(d, locale) }));
  const date = picked ?? days.find((d) => d !== today || !batch.marked) ?? "";
  const off = batch.on[date];
  const noDay: TellProblem | null = !date ? "noDay" : date < today || date > end ? "range" : batch.marked && date === today ? "marked" : off ? null : "notClassDay";

  const badDates = from ? holidayProblem(from, to, today) : "order";
  const inside = (b: FlowBatch) => Object.entries(b.on).filter(([d, c]) => d >= from && d <= to && !c.x && !(b.marked && d === today)).length;
  const daysOff = badDates ? 0 : (all ? batches : [batch]).reduce((n, b) => n + inside(b), 0);

  const again = kind === "own" ? last.find((l) => l.batch === (all ? ALL : batch.id)) : undefined;
  const old = again?.old.filter((o) => text.includes(o.said)) ?? [];

  const pickBatch = (id: string) => {
    setBatch(id);
    setChosen([]);
    setPicked(undefined);
    if (id === ALL) setWho("all");
  };
  const check = (form: FormData): TellProblem | null => {
    const words = String(form.get("text") ?? "");
    if (charsLeft(words) < 0) return "long";
    if (kind === "own") return !words.trim() ? "text" : who !== "all" && !all && !chosen.length ? "who" : null;
    if (kind === "no") return noDay;
    return badDates === "long" ? "longHoliday" : badDates;
  };

  const kinds: { v: Kind | "time" | "extra"; href?: string }[] = [
    { v: "own" },
    { v: "no" },
    { v: "time", href: `/host/batches/${batch.id}/time?from=message` },
    { v: "extra", href: `/host/today/extra?batch=${batch.id}&from=message` },
    { v: "hol" },
  ];
  const label = (k: (typeof kinds)[number]) => (
    <span className="flex items-center gap-1.5">
      {icons[k.v]}
      {t(`say.${k.v}`)}
    </span>
  );

  return (
    <TellForm
      state={state}
      nonce={nonce}
      page={page.id}
      to={people}
      locale={locale}
      verb={kind}
      check={check}
      none={kind === "own" && !all && who !== "all" && batch.people.length ? tm("pickWho") : undefined}
      add={kind === "own" && !all && !batch.people.length ? `/host/batches/${batch.id}/add` : undefined}
    >
      {batches.length > 1 ? (
        <fieldset className="min-w-0">
          <legend className="mb-1.5 text-body font-semibold text-ink">{t("to")}</legend>
          <div className="snap-row -mx-4 flex items-center scroll-px-4 gap-2 overflow-x-auto px-4 py-0.5" data-testid="msg-to">
            <Pick
              // "All my classes" is no choice for one day off: the row starts again on a batch.
              key={kind === "no" ? "one" : "all"}
              row
              name="batch"
              value={all ? ALL : batch.id}
              options={[...batches.map((b) => ({ v: b.id, label: b.name })), ...(kind === "no" ? [] : [{ v: ALL, label: tm("allClasses") }])]}
              onPick={pickBatch}
              testId="msg-batch"
            />
          </div>
          {all && <p className="mt-1.5 text-small break-words text-ink-2" data-testid="msg-all-classes">{t("toAll", { page: page.name })}</p>}
        </fieldset>
      ) : (
        <p className="text-body break-words text-ink-2">
          <input type="hidden" name="batch" value={batch.id} />
          {t("to")}: <span className="font-semibold text-ink">{batch.name}</span>
        </p>
      )}

      <fieldset className="min-w-0">
        <legend className="mb-1.5 text-body font-semibold text-ink">{t("sayLabel")}</legend>
        <div className="flex flex-wrap gap-2" onPointerDown={HolidayDates.warm} data-testid="msg-kinds">
          {kinds.map((k) =>
            k.href ? (
              <Link key={k.v} href={k.href} prefetch={false} className={pickChip} data-testid={`msg-kind-${k.v}`}>
                {label(k)}
              </Link>
            ) : (
              <Pick key={k.v} name="say" value={kind} options={[{ v: k.v, label: label(k) }]} onPick={(v) => setKind(v as Kind)} testId={`msg-kind-${k.v}`} />
            ),
          )}
        </div>
      </fieldset>

      {kind === "own" && (
        <>
          <div>
            <Words label={t("yourWords")} start={text} box={box} onText={setText} />
            {again && !text && (
              <button
                type="button"
                onClick={() => {
                  box.current!.value = again.body;
                  box.current!.dispatchEvent(new Event("input", { bubbles: true }));
                }}
                className="pressable mt-1 flex w-full items-start gap-2.5 rounded-card border-[1.5px] border-line bg-surface p-3 text-left text-body text-ink"
                data-testid="msg-last"
              >
                {icons.last}
                <span className="min-w-0">
                  <span className="block font-semibold">{t("last")}</span>
                  <span className="line-clamp-3 break-words text-ink-2">{again.body}</span>
                </span>
              </button>
            )}
            {old.length > 0 && (
              <p role="status" className="mt-1 rounded-chip bg-wait px-3 py-2 text-body font-semibold break-words text-warn-ink" data-testid="msg-old">
                {t("lastOld", { n: old.length, dates: old.map((o) => o.text).join(" · ") })}
              </p>
            )}
          </div>
          {!all && batch.people.length > 0 && (
            <div className="space-y-3">
              <input type="hidden" name="who" value={who} />
              <Segmented
                label={tm("toWhom")}
                value={who}
                onChange={(v) => {
                  setWho(v);
                  setChosen([]);
                }}
                options={(["all", "some", "one"] as const).map((value) => ({ value, label: tm(`who.${value}`) }))}
              />
              {who !== "all" && <People people={batch.people} one={who === "one"} chosen={chosen} onChosen={setChosen} />}
            </div>
          )}
        </>
      )}

      {kind === "no" && (
        <>
          <div>
            <DayChips key={batch.id} label={t("whichDay")} days={chips} value={date} min={today} max={end} onDay={setPicked} />
            <p className="mt-2 text-small text-ink-2">{t("noNote")}</p>
          </div>
          {off && !noDay ? (
            <Ready key={batch.id} text={readyText(tm, locale, "no", { ...facts, date, usual: off.t, still: off.still })} />
          ) : (
            date && <p className="rounded-chip bg-wait px-3 py-2 text-body font-semibold text-warn-ink" data-testid="msg-no-day">{noDay === "marked" ? t("marked") : tc(noDay === "range" ? "problem.range" : "problem.notClassDay")}</p>
          )}
        </>
      )}

      {kind === "hol" && (
        <>
          <div className="space-y-2">
            <div className="min-h-20">
              <HolidayDates from={from} to={to} today={today} onDates={setDates} />
            </div>
            {!badDates && <p className="text-body font-semibold text-ink" data-testid="msg-holiday-days">{tm("holidayDays", { n: daysOff })}</p>}
            <p className="text-small text-ink-2">{tm("holidayNote")}</p>
          </div>
          {!badDates && <Ready key={batchId} text={readyText(tm, locale, "hol", { ...facts, from, to, all })} />}
        </>
      )}
    </TellForm>
  );
}
