import { withWords } from "@/i18n/words";
import { randomUUID } from "node:crypto";
import { Undo2 } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { TopBar } from "@/components/aangan/TopBar";
import type { Locale } from "@/i18n/config";
import { dayDate } from "@/lib/attendance/format";
import { addDays, indiaToday, isIsoDate } from "@/lib/attendance/rules";
import { accountOrGuest } from "@/lib/auth/guard";
import { loadPageOfBatch } from "@/lib/host/load";
import { labelsFrom, timeRange } from "@/lib/host/timings";
import { AHEAD_DAYS } from "@/lib/message/compose";
import { nextMonday, readyText, type Times } from "@/lib/message/ready";
import { batchWhen, newTimesFrom, timeOnDate, type DayTimes } from "@/lib/roster/format";
import { createSupabaseServer } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { BATCH_COLS, loadAhead, loadRecipients, type Ahead, type BatchRow } from "../../../message/load";
import { BackToBatches } from "../../BackToBatches";
import { BackForm } from "./BackForm";
import { TimeForm } from "./TimeForm";

export const metadata = { title: "Change time" };
export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f-]{36}$/i;
type Q = { cancel?: string; from?: string; date?: string; undo?: string; id?: string };
type Coming = { date: string; line: string; off?: boolean; undo: string; key: string };

/**
 * S6d · one class at a different time on one date (today … +60). R2b (part 2): or every week from next Monday on; the
 * parents are told in the same step. Below: what is coming up in this batch, each taken back with "Remove", which shows
 * the message first. Cancelling one day lives in Message › No class.
 */
async function TimeChangePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Q> }) {
  const [{ id }, q] = await Promise.all([params, searchParams]);
  const account = await accountOrGuest();
  if (!account) redirect(`/signin?as=host&next=/host/batches/${encodeURIComponent(id)}/time`);
  if (!UUID.test(id)) notFound();
  if (q.cancel === "1") redirect(`/host/message?kind=cancel&batch=${id}`);
  const supabase = await createSupabaseServer();
  const page = await loadPageOfBatch(supabase, id);
  if (!page) redirect("/host");
  const today = indiaToday();
  const { data, error } = await supabase.from("batch").select(BATCH_COLS).eq("id", id).eq("business_id", page.id).eq("active", true).maybeSingle();
  if (error) throw new Error("batch failed");
  const batch = data as BatchRow | null;
  if (!batch) notFound();
  const [t, tt, tm, ts, tw, locale, aheads, recipients] = await Promise.all([
    getTranslations("classTime"),
    getTranslations("tell"),
    getTranslations("message"),
    getTranslations("slot"),
    getTranslations("when"),
    getLocale() as Promise<Locale>,
    loadAhead(supabase, [batch], today),
    loadRecipients(supabase, [batch.id]),
  ]);
  const ahead = aheads.get(batch.id)!;
  const people = recipients.get(batch.id) ?? [];
  const self = `/host/batches/${batch.id}/time`;
  const names = { batch: batch.name, page: page.name };

  // ── One change taken back ──
  const back = q.undo ? takeBack(q, ahead, batch) : null;
  if (q.undo && !back) redirect(self);
  if (back) {
    const { say, date, usual, time, picked } = back;
    const words = say === "on" ? "on" : say === "back" ? "back" : "off";
    return (
      <>
        <TopBar main title={tt(`${words}.title`)} start={<BackToBatches href={self} />} />
        <main className="step-enter mx-auto max-w-lg space-y-5 px-4 pt-2 pb-4">
          <header>
            <h2 className="font-display text-h2 break-words text-ink">{batch.name}</h2>
            <p className="mt-1 text-body break-words text-ink-2">{tt(`${words}.note`, { date: dayDate(date, locale), time: timeRange(...(time ?? usual)) })}</p>
          </header>
          <BackForm nonce={randomUUID()} page={page.id} batch={batch.id} say={say} date={date} id={q.id} people={people} picked={picked} text={readyText(tm, locale, say, { ...names, date, usual, time })} locale={locale} />
        </main>
      </>
    );
  }

  // ── A new time ──
  const L = labelsFrom((k, v) => tw(k as never, v as never));
  const from = nextMonday(today);
  const day = (d: number) => batchWhen([d], "", "", L);
  const week = [...batch.days].sort((a, b) => a - b).map((d) => ({ d, name: day(d), now: timeOnDate(addDays(from, d - 8), batch), soon: timeOnDate(addDays(from, d - 1), batch) }));
  const asTimes = (pick: "now" | "soon") => Object.fromEntries(week.map((w) => [String(w.d), w[pick]])) as DayTimes;
  const waiting = newTimesFrom(batch, today);
  const coming: Coming[] = [
    ...ahead.changes.map((c) => ({ date: c.date, line: timeRange(c.start, c.end), undo: `undo=back&date=${c.date}`, key: `t${c.date}` })),
    ...ahead.cancels.map((d) => ({ date: d, line: t("cancelledWord"), off: true, undo: `undo=on&date=${d}`, key: `c${d}` })),
    ...ahead.extras.map((x) => ({ date: x.date, line: `${t("extraWord")} · ${timeRange(x.start, x.end)}`, undo: `undo=xoff&id=${x.id}`, key: x.id })),
    ...ahead.slots.map((x) => ({ date: x.date, line: `${x.picked ? ts("picked") : t("extraWord")} · ${timeRange(x.start, x.end)}`, undo: `undo=soff&id=${x.id}`, key: x.id })),
  ].sort((a, b) => a.date.localeCompare(b.date));

  return (
    <>
      <TopBar main title={t("changeTitle")} start={<BackToBatches href={q.from === "message" ? "/host/message" : `/host/batches/${batch.id}`} />} />
      <main className="step-enter mx-auto max-w-lg space-y-6 px-4 pt-2 pb-12">
        <header>
          <h2 className="font-display text-h2 break-words text-ink">{batch.name}</h2>
          <p className="mt-1 text-body break-words text-ink-2" data-testid="time-now">{t("now", { when: batchWhen(batch.days, "", "", L, asTimes("now")) })}</p>
          {waiting && (
            <p className="text-body font-semibold break-words text-ink" data-testid="time-waiting">
              {tw("fromDay", { date: dayDate(waiting, locale) })}: {batchWhen(batch.days, "", "", L, asTimes("soon"))}
            </p>
          )}
        </header>
        <TimeForm
          nonce={randomUUID()}
          page={{ id: page.id, name: page.name }}
          batch={{ id: batch.id, name: batch.name, people }}
          on={ahead.on}
          week={week}
          days={batchWhen(batch.days, "", "", L)}
          split={!!batch.day_times}
          from={from}
          kept={ahead.changes.filter((c) => c.date >= from)}
          today={today}
          last={addDays(today, AHEAD_DAYS)}
          locale={locale}
          start={q.date && isIsoDate(q.date) && q.date >= today && q.date <= addDays(today, AHEAD_DAYS) ? q.date : undefined}
        />
        <section>
          <h2 className="mb-1.5 text-body font-semibold text-ink">{t("upcoming")}</h2>
          {coming.length === 0 ? (
            <p className="text-body text-ink-2" data-testid="time-none">{t("none")}</p>
          ) : (
            <ul className="lines rounded-card bg-surface px-3 shadow-card" data-testid="time-list">
              {coming.map((c) => (
                <li key={c.key} className="flex items-center gap-3 py-2.5" data-testid="time-item" data-undo={c.undo.slice(5).split("&")[0]}>
                  <span className="min-w-0 flex-1">
                    <span className="block text-body font-semibold break-words text-ink">{dayDate(c.date, locale)}</span>
                    <span className={cn("block text-small break-words", c.off ? "font-semibold text-danger" : "text-ink-2")}>{c.line}</span>
                  </span>
                  <Link href={`${self}?${c.undo}`} prefetch={false} aria-label={`${t("remove")}: ${dayDate(c.date, locale)}, ${c.line}`} className="pressable inline-flex min-h-11 shrink-0 items-center gap-2 rounded-card border-[1.5px] border-line bg-surface px-3 text-body font-semibold text-ink" data-testid="time-remove">
                    <Undo2 className="size-4" aria-hidden />
                    {t("remove")}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </>
  );
}

/** The change an address asks to take back, only if it is still there. */
function takeBack(q: Q, ahead: Ahead, batch: BatchRow): { say: "on" | "back" | "xoff" | "soff"; date: string; usual: Times; time?: Times; picked: boolean } | null {
  const date = q.date ?? "";
  if (q.undo === "on" && ahead.cancels.includes(date)) return { say: "on", date, usual: timeOnDate(date, batch), picked: false };
  if (q.undo === "back" && ahead.changes.some((c) => c.date === date)) return { say: "back", date, usual: timeOnDate(date, batch), picked: false };
  const x = (q.undo === "xoff" ? ahead.extras : q.undo === "soff" ? ahead.slots : []).find((e) => e.id === q.id);
  return x ? { say: q.undo as "xoff" | "soff", date: x.date, usual: timeOnDate(x.date, batch), time: [x.start, x.end], picked: x.picked === true } : null;
}

export default withWords("app/host/batches/[id]/time/page", TimeChangePage);
