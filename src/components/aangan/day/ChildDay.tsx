import { CalendarX, Check, ChevronRight, UserRound } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import type { ReactNode } from "react";
import type { Locale } from "@/i18n/config";
import { canCancel, classOverToday } from "@/lib/attendance/notices";
import { nthKey } from "@/lib/attendance/nth";
import { indiaMinutes, toMinutes } from "@/lib/attendance/rules";
import { dayDate, dayMonth } from "@/lib/attendance/format";
import { childDays, feeLines, noteToday, staleAt, type ChildDay as Day, type Kid, type MyDay } from "@/lib/day/rules";
import { monthWord } from "@/lib/fees/format";
import { labelsFrom, timeRange } from "@/lib/host/timings";
import { batchWhen } from "@/lib/roster/format";
import { formatINR } from "@/lib/rules/format";
import { cn } from "@/lib/utils";
import { dayWord, type WeekLine } from "@/lib/week/rules";
import { DayAction } from "./DayAction";
import { PayButton } from "./PayButton";
import { StayFresh } from "./StayFresh";

/** Fees on Home before "n more" (every one of them stands on My classes). */
const HOME_FEES = 2;

/**
 * R3b · "Your child's day", drawn on the server for Home and My classes. Only for the signed-in parent who confirmed the
 * child (my_day, my_week); no strip and no empty box for anybody else. First name, class, page, host, today's real time;
 * "Can't come?", a fee that is due, and one line while a question waits. Never a flat, a number or a UPI ID.
 */
export async function ChildDay({ day, week, locale, home = false }: { day: MyDay | null; week: WeekLine[]; locale: Locale; /** Home: short, with the way to My classes. */ home?: boolean }) {
  if (!day) return null;
  const days = childDays(week, day);
  const today = days.filter((d) => d.now);
  const later = days.filter((d) => !d.now && d.next);
  const fees = feeLines(day);
  if (!days.length && !fees.length && !(home && day.asks)) return null;
  const [t, tw] = await Promise.all([getTranslations("day"), getTranslations("week")]);
  const who = nameOf(t);
  const shown = home ? fees.slice(0, HOME_FEES) : fees;
  const ends = staleAt(week, day.today);
  return (
    <section aria-label={t("label")} className="space-y-2.5" data-testid="child-day">
      {today.length > 0 && (
        <div className="divide-y divide-white/20 rounded-sheet bg-lead px-4 text-white shadow-lead">
          {today.map((d) => (
            <Today key={d.kid.id} d={d} day={day} week={week} locale={locale} one={today.length === 1} />
          ))}
        </div>
      )}
      {later.map((d) => (
        <Link key={d.key} href={`/activities/${d.kid.id}`} prefetch={false} className="pressable flex min-h-11 items-center gap-2 text-body text-ink-2" data-testid="day-next">
          <UserRound className="size-5 shrink-0" aria-hidden />
          <span className="min-w-0 break-words">
            <b className="font-semibold text-ink">{who(d.kid)}</b> ·{" "}
            {t("next", { batch: d.next!.title, when: nextWhen(d.next!, day.today, locale, tw("tomorrow")), time: timeRange(d.next!.start) })}
          </span>
          <ChevronRight className="size-5 shrink-0 text-ink-3" aria-hidden />
        </Link>
      ))}
      {home && day.asks > 0 && (
        <Link href="/activities" prefetch={false} className="pressable flex min-h-14 items-center gap-3 rounded-card bg-wait px-4 py-2.5" data-testid="day-asks">
          <span className="min-w-0 flex-1 break-words text-body-strong text-ink">{t("asks", { n: day.asks })}</span>
          <span className="shrink-0 text-body font-bold text-lead-ink underline underline-offset-4">{t("answer")}</span>
        </Link>
      )}
      {shown.length > 0 && (
        <ul className="space-y-2" data-testid="day-fees">
          {shown.map((f) => {
            const amount = formatINR(f.amount, locale);
            const month = monthWord(f.period, day.today, locale);
            const of = [who(f.kid), f.kid.batch, f.kid.page].join(" · ");
            return (
              <li key={`${f.kid.id} ${f.period}`} className="flex items-center gap-3 rounded-card bg-wait py-2.5 pr-2.5 pl-4" data-testid="day-fee" data-period={f.period}>
                <span className="min-w-0 flex-1">
                  <span className="block break-words text-body-strong text-ink">{t("fee", { month, amount })}</span>
                  <span className="line-clamp-2 break-words text-small text-ink-2">{of}</span>
                </span>
                <PayButton
                  enrollment={f.kid.id}
                  period={f.period}
                  title={f.kid.host ? t("payTitle", { amount, host: f.kid.host }) : t("fee", { month, amount })}
                  note={`${month} · ${of}`}
                  label={t("pay")}
                  aria={t("payLabel", { amount, child: who(f.kid), month })}
                />
              </li>
            );
          })}
          {fees.length > shown.length && (
            <li>
              <Link href="/activities" prefetch={false} className="pressable inline-flex min-h-11 items-center text-body font-semibold text-brand underline underline-offset-4" data-testid="day-more-fees">
                {t("moreFees", { n: fees.length - shown.length })}
              </Link>
            </li>
          )}
        </ul>
      )}
      <StayFresh inMin={ends ? Math.max(toMinutes(ends) - indiaMinutes(), 0) : null} />
    </section>
  );
}

type T = Awaited<ReturnType<typeof getTranslations<"day">>>;
export const nameOf = (t: T) => (k: Kid) => k.child?.trim() || (k.age_band === "adults" ? t("you") : t("childAges", { band: k.age_band.replace("-", "–") }));

/** "Tomorrow", "Mon": the week is never longer than six days ahead. */
export function nextWhen(l: WeekLine, today: string, locale: Locale, tomorrow: string): string {
  if (dayWord(l.day, today) === "tomorrow") return tomorrow;
  return new Intl.DateTimeFormat(locale === "hi" ? "hi-IN" : "en-IN", { weekday: "short", timeZone: "UTC" }).format(new Date(`${l.day}T00:00:00Z`));
}

/** One child today, on the violet card: when, who, which class, and what they can do about it. */
async function Today({ d, day, week, locale, one }: { d: Day; day: MyDay; week: WeekLine[]; locale: Locale; one: boolean }) {
  const [t, tp, ts, tw] = await Promise.all([getTranslations("day"), getTranslations("parentClass"), getTranslations("slot"), getTranslations("when")]);
  const { kid } = d;
  const l = d.now!;
  const name = nameOf(t)(kid);
  const time = timeRange(l.start, l.end);
  const moved = !l.off && l.kind === "class" && (kid.start !== kid.usual_start || kid.end !== kid.usual_end);
  const kind = l.kind === "extra" ? ts("n1") : l.kind === "slot" ? ts(nthKey(l.n ?? 1)) : null;
  const L = labelsFrom((k, v) => tw(k as never, v as never));
  const note = "break-words text-body text-lead-sub";
  return (
    <div className={cn("space-y-3 py-4", one ? "" : "first:pt-3.5 last:pb-3.5")} data-testid="day-kid" data-kid={kid.id}>
      <Link href={`/activities/${kid.id}`} prefetch={false} className="pressable block space-y-0.5" data-testid="day-open">
        <span className="flex flex-wrap items-baseline justify-between gap-x-3 text-small font-bold text-lead-sub">
          <span className="min-w-0 break-words" data-testid="day-when">{l.off ? t("cancelled", { time }) : t("today", { time })}</span>
          {d.more > 0 && <span data-testid="day-more">{t("more", { n: d.more })}</span>}
        </span>
        <span className={cn("line-clamp-3 break-words font-display leading-tight font-bold text-white", one && name.length <= 16 ? "text-display" : "text-h1")}>{name}</span>
        <span className={cn("block", note)} data-testid="day-class">{[kid.batch, kid.page, kid.host].filter(Boolean).join(" · ")}</span>
      </Link>
      {(l.off || moved || kind || kid.new || d.off.length > 0) && (
        <div className="space-y-1 text-body font-semibold text-white" data-testid="day-changes">
          {l.off && (
            <p className="flex items-start gap-2">
              <CalendarX className="mt-0.5 size-5 shrink-0" aria-hidden />
              <span className="min-w-0 break-words">{tp("cancelledOn", { date: dayDate(day.today, locale) })}</span>
            </p>
          )}
          {moved && <p className="break-words">{t("moved", { time: timeRange(kid.usual_start, kid.usual_end) })}</p>}
          {kind && <p className="break-words">{kind}</p>}
          {d.off.map((x) => (
            <p key={`${x.thing} ${x.start}`} className="break-words">{t("alsoOff", { batch: x.title, time: timeRange(x.start) })}</p>
          ))}
          {kid.new && <p className="break-words">{tw("fromDayTimes", { date: dayDate(kid.new.from, locale), when: batchWhen(kid.days, kid.new.start, kid.new.end, L, kid.new.day_times) })}</p>}
        </div>
      )}
      {!l.off && <KidAction kid={kid} day={day} week={week} locale={locale} name={name} onDark />}
    </div>
  );
}

/** "Can't come?" for one child in one class, or what was already told with the way back. Also on the class page. */
export async function KidAction({ kid, day, week, locale, name, onDark = false, page = false, after }: { kid: Kid; day: Pick<MyDay, "today" | "parent">; week: WeekLine[]; locale: Locale; name: string; onDark?: boolean; /** The class page: leave can be sent on any day, and the notes stand in a list of their own. */ page?: boolean; after?: ReactNode }) {
  const [t, tp, ta, tc] = await Promise.all([getTranslations("day"), getTranslations("parentClass"), getTranslations("attendance"), getTranslations("common")]);
  const n = noteToday(kid, day.today);
  const now = indiaMinutes();
  const times = { start: kid.start, end: kid.end };
  const over = classOverToday(times, kid.expected, now);
  const mine = week.filter((l) => l.thing === kid.id && l.day === day.today && !l.off);
  const away = n && n.kind !== "late";
  const today = mine[0];
  const back = !page && n && canCancel(n, times, day.today, now, kid.expected);
  const show = page || (!away && !!today);
  const told = n && !page && (
    <p className={cn("flex min-w-0 items-start gap-2 py-1.5 text-body font-semibold", onDark ? "text-white" : "text-ink")} data-testid="day-told" data-kind={n.kind}>
      <Check className="mt-0.5 size-5 shrink-0" strokeWidth={3} aria-hidden />
      <span className="min-w-0 break-words">
        {[
          n.kind === "late" ? tp("kindLate") : n.kind === "absent" ? tp("kindAbsent") : n.from === n.to ? tp("kindLeaveOne", { date: dayMonth(n.from, locale) }) : tp("kindLeave", { from: dayMonth(n.from, locale), to: dayMonth(n.to, locale) }),
          n.reason && ta(`reasons.${n.reason}`),
          kid.host ? tp("sentTo", { host: kid.host }) : tp("sentToNoName"),
          n.seen && tp("seen"),
        ]
          .filter(Boolean)
          .join(" · ")}
      </span>
    </p>
  );
  return (
    <DayAction
      key={kid.id}
      ask={{
        enrollment: kid.id,
        title: today ? (kid.child?.trim() ? t("sheetToday", { child: kid.child.trim(), time: timeRange(today.start, today.end) }) : t("sheetMe", { time: timeRange(today.start, today.end) })) : t("cantCome"),
        child: kid.child,
        host: kid.host,
        parent: day.parent,
        batch: kid.batch,
        code: kid.code,
        days: kid.days,
        today: day.today,
        start: kid.start,
        end: kid.end,
        expected: kid.expected,
        later: over && mine.length > 0,
        notices: kid.notices,
        locale,
      }}
      button={
        show
          ? {
              text: t("cantCome"),
              aria: `${t("cantCome")} ${name}, ${kid.batch}`,
              look: cn(
                "pressable flex min-h-[52px] w-full items-center justify-center rounded-card px-4 py-3 text-center text-body leading-tight font-bold",
                onDark ? (n && !page ? "border-[1.5px] border-white/40 text-white" : "bg-surface text-lead-ink") : "bg-brand-tint text-brand",
              ),
            }
          : null
      }
      told={told}
      back={
        back
          ? {
              note: n!,
              text: tp(n!.kind === "leave" ? "cancelLeave" : "cancel"),
              look: cn("pressable min-h-11 text-left text-body font-bold underline underline-offset-4 disabled:opacity-60", onDark ? "text-white" : "text-brand"),
              words: { failed: tp("failed"), cancelled: tp("cancelled"), undo: tp("undo"), slow: { slow: tc("slow"), retry: tc("tryAgain") } },
            }
          : null
      }
      after={after}
    />
  );
}
