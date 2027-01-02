import { withWords } from "@/i18n/words";
import { randomUUID } from "node:crypto";
import { ChevronRight } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BackLink } from "@/components/aangan/BackLink";
import { TopBar } from "@/components/aangan/TopBar";
import type { Locale } from "@/i18n/config";
import { weekdayName } from "@/lib/attendance/format";
import { addDays, indiaToday, isIsoDate, weekday, type IsoDate } from "@/lib/attendance/rules";
import { accountOrGuest } from "@/lib/auth/guard";
import { loadFeatures, usedTool } from "@/lib/host/features";
import { loadMyPages } from "@/lib/host/load";
import { timeRange } from "@/lib/host/timings";
import { AHEAD_DAYS } from "@/lib/message/compose";
import type { Times } from "@/lib/message/ready";
import { timeOnDate } from "@/lib/roster/format";
import { createSupabaseServer } from "@/lib/supabase/server";
import { BATCH_COLS, loadAhead, loadRecipients, nextBatch, type BatchRow } from "../../message/load";
import { ExtraForm, type ExtraBatch } from "./ExtraForm";

export const metadata = { title: "Extra class" };
export const dynamic = "force-dynamic";

type Q = { batch?: string; every?: string; date?: string; /** `date` in addresses from before R2b. */ d?: string; from?: string };
/** S13c: at most 2 extra ones a day beside the normal class (the database's rule). */
const MAX_SLOTS = 2;
const CHIP_DAYS = 14;

/** As long as the usual class, starting at `from` (the end of that day's last class); the usual time if it won't fit. */
function rightAfter([start, end]: Times, from: string): Times {
  const min = (x: string) => Number(x.slice(0, 2)) * 60 + Number(x.slice(3));
  const text = (n: number) => `${String(Math.floor(n / 60)).padStart(2, "0")}:${String(n % 60).padStart(2, "0")}`;
  const to = min(from) + (min(end) - min(start));
  return to < 24 * 60 ? [from, text(to)] : [start, end];
}

/**
 * S10b · Extra class: one class on one date; the batch's weekdays never change. R2b (part 2): save and tell the parents
 * in one step. The batches of every class page of hers, as on Today; the message goes to the chosen batch only.
 */
async function ExtraClassPage({ searchParams }: { searchParams: Promise<Q> }) {
  const q = await searchParams;
  const account = await accountOrGuest();
  if (!account) redirect("/signin?as=host&next=/host/today/extra");
  const supabase = await createSupabaseServer();
  const pages = (await loadMyPages(supabase)).filter((p) => p.type === "class" && !p.closed_at);
  if (!pages.length) redirect("/host");
  const [t, tt, tc, locale, res, features] = await Promise.all([
    getTranslations("extraClass"),
    getTranslations("today"),
    getTranslations("common"),
    getLocale() as Promise<Locale>,
    supabase.from("batch").select(BATCH_COLS).in("business_id", pages.map((p) => p.id)).eq("active", true).order("start_time").order("name"),
    loadFeatures(),
  ]);
  if (res.error) throw new Error("batches failed");
  const rows = (res.data ?? []) as BatchRow[];
  if (!rows.length) redirect("/host/batches/new");
  const pageOf = (b: BatchRow) => pages.find((p) => p.id === b.business_id)!;
  const today = indiaToday();

  // "Add Thursday every week instead": a list, each batch opens its own form with that day ticked.
  if (q.every === "1") {
    if (rows.length === 1) redirect(`/host/batches/${rows[0]!.id}/edit?day=${weekday(today)}`);
    return (
      <>
        <TopBar title={tt("addToday")} start={<BackLink href="/host/today" label={tc("back")} />} />
        <main className="step-enter mx-auto max-w-lg space-y-4 px-4 pt-2 pb-12">
          <h1 className="font-display text-h1 text-ink">{tt("addTodayTitle")}</h1>
          <p className="text-body text-ink-2">{tt("addTodayBody", { day: weekdayName(today, locale) })}</p>
          <ul className="lines" data-testid="extra-batches">
            {rows.map((b) => (
              <li key={b.id}>
                <Link href={`/host/batches/${b.id}/edit?day=${weekday(today)}`} prefetch={false} className="pressable flex min-h-16 items-center gap-3 rounded-card bg-surface p-4 shadow-card" data-testid="extra-every-batch">
                  <span className="min-w-0 flex-1">
                    <span className="block text-body-strong break-words text-ink">{b.name}</span>
                    <span className="block text-small break-words text-ink-2">{[timeRange(b.start_time, b.end_time), pages.length > 1 ? pageOf(b).name : null].filter(Boolean).join(" · ")}</span>
                  </span>
                  <ChevronRight className="size-5 shrink-0 text-ink-3" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </main>
      </>
    );
  }

  // S13c: with "Second class, or a few students" On a day that has a class can take one more (until it has 2 extra ones). Off: only days
  // without one; a cancelled weekly day may become the extra class.
  const second = features.on.second_class;
  const last = addDays(today, CHIP_DAYS);
  const farthest = addDays(today, AHEAD_DAYS);
  const [ahead, people] = await Promise.all([loadAhead(supabase, rows, today), loadRecipients(supabase, rows.map((b) => b.id)), second && usedTool("second_class")]);
  const batches = rows.map((b): ExtraBatch => {
    const a = ahead.get(b.id)!;
    const open: ExtraBatch["open"] = {};
    for (let d: IsoDate = today; d <= farthest; d = addDays(d, 1)) {
      const more = a.slots.filter((s) => s.date === d);
      const usual = timeOnDate(d, b);
      const ends = [...(a.on[d] ? [a.on[d]!.t[1]] : []), ...more.map((s) => s.end)].sort();
      if (second ? more.length < MAX_SLOTS : !a.on[d]) open[d] = { n: ends.length, t: ends.length ? rightAfter(usual, ends.at(-1)!) : usual };
    }
    const page = pageOf(b);
    return { id: b.id, name: b.name, page: { id: page.id, name: page.name }, usual: [b.start_time, b.end_time], people: people.get(b.id) ?? [], open };
  });
  const first = rows.find((b) => b.id === q.batch)?.id ?? nextBatch(rows, ahead, today)!;
  const day = q.date ?? q.d;
  const asked = day && isIsoDate(day) && batches.find((b) => b.id === first)!.open[day] ? day : undefined;
  const back = q.from === "message" ? `/host/message?batch=${first}` : q.from === "batch" ? `/host/batches/${first}` : q.from === "students" ? `/host/students?b=${first}` : "/host/today";

  return (
    <>
      <TopBar main title={t("title")} start={<BackLink href={back} label={tc("back")} />} />
      <main className="step-enter mx-auto max-w-lg space-y-4 px-4 pt-1 pb-4">
        <p className="text-body text-ink-2">{t("intro")}</p>
        <ExtraForm
          nonce={randomUUID()}
          batches={[...batches.filter((b) => b.id === first), ...batches.filter((b) => b.id !== first)]}
          first={first}
          start={asked}
          second={second}
          offer={!!features.tools.second_class?.ask}
          isNew={!!features.tools.second_class?.fresh}
          pages={pages.length > 1}
          today={today}
          last={last}
          farthest={farthest}
          locale={locale}
        />
      </main>
    </>
  );
}

export default withWords("app/host/today/extra/page", ExtraClassPage);
