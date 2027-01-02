import { withWords } from "@/i18n/words";
import { randomUUID } from "node:crypto";
import { CalendarPlus, CalendarRange, CalendarX2, ChevronRight, Clock, Pencil, RotateCcw } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ToolOffer } from "@/components/aangan/tools/ToolOffer";
import { TopBar } from "@/components/aangan/TopBar";
import { MessageSwitch } from "@/components/aangan/WorkSwitch";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/i18n/config";
import { dayDate } from "@/lib/attendance/format";
import { addDays, indiaToday, isIsoDate } from "@/lib/attendance/rules";
import { accountOrGuest } from "@/lib/auth/guard";
import { loadFamiliesOffer } from "@/lib/families/load";
import { AHEAD_DAYS } from "@/lib/message/compose";
import { loadPageOfBatch } from "@/lib/host/load";
import { oldDates } from "@/lib/message/old-dates";
import { createSupabaseServer } from "@/lib/supabase/server";
import { BackToToday } from "../attendance/BackToToday";
import { BATCH_COLS, loadAhead, loadRecipients, nextBatch, type BatchRow } from "./load";
import { MessageFlow, type FlowBatch, type Last } from "./MessageFlow";

export const metadata = { title: "Message" };
export const dynamic = "force-dynamic";

const small = "size-4.5 shrink-0";
const UUID = /^[0-9a-f-]{36}$/i;
type Q = { kind?: string; batch?: string; date?: string; wa?: string };

/**
 * S8 · Message (host Today's third big action), this page's parents only. R2b (part 2): one screen, the next batch
 * chosen, one button. Parents' numbers never reach this page: only first names and the last 4 digits.
 */
async function MessagePage({ searchParams }: { searchParams: Promise<Q> }) {
  const q = await searchParams;
  const account = await accountOrGuest();
  if (!account) redirect("/signin?as=host&next=/host/message");
  const supabase = await createSupabaseServer();
  // R2a: the page of the batch she came from, else the class page in use.
  const page = await loadPageOfBatch(supabase, q.batch && UUID.test(q.batch) ? q.batch : null);
  if (!page) redirect("/host");
  const today = indiaToday();
  const [t, to, tx, locale, batchesRes, offer, lastRes] = await Promise.all([
    getTranslations("message"),
    getTranslations("offer"),
    getTranslations("extraTools"),
    getLocale() as Promise<Locale>,
    supabase.from("batch").select(BATCH_COLS).eq("business_id", page.id).eq("active", true).order("start_time").order("name"),
    // O4 only on a plain visit, never when this screen opens with something to finish.
    q.kind ? false : loadFamiliesOffer(page.id),
    supabase.rpc("message_last", { p_business: page.id }),
  ]);
  if (batchesRes.error) throw new Error("batches failed");
  const raw = (batchesRes.data ?? []) as BatchRow[];
  const ids = raw.map((b) => b.id);
  const [ahead, people] = await Promise.all([loadAhead(supabase, raw, today), loadRecipients(supabase, ids)]);
  const first = raw.find((b) => b.id === q.batch)?.id ?? nextBatch(raw, ahead, today);
  const batches: FlowBatch[] = [...raw.filter((b) => b.id === first), ...raw.filter((b) => b.id !== first)].map((b) => {
    const { on, marked } = ahead.get(b.id)!;
    return { id: b.id, name: b.name, people: people.get(b.id) ?? [], on, marked };
  });

  // ★8 Last time: what this batch got last, also when it went to all of her classes.
  const sent = (lastRes.data ?? []) as { batch: string | null; body: string; at: string }[];
  const last = ["all", ...ids].flatMap((id): Last[] => {
    const m = sent.filter((x) => x.batch === null || x.batch === id).sort((a, b) => b.at.localeCompare(a.at))[0];
    if (!m) return [];
    return [{ batch: id, body: m.body, old: oldDates(m.body, indiaToday(new Date(m.at)), today).map((o) => ({ said: o.said, text: dayDate(o.date, locale) })) }];
  });

  return (
    <>
      <TopBar main title={t("title")} start={<BackToToday />} />
      <main className="step-enter mx-auto max-w-lg space-y-5 px-4 pt-2 pb-4">
        {q.wa === "gone" && (
          <p role="status" className="rounded-chip bg-wait px-3 py-2 text-body font-semibold text-warn-ink" data-testid="msg-link-gone">
            {t("linkGone")}
          </p>
        )}
        <div className="empty:hidden">
          <MessageSwitch at={page.id} />
        </div>
        {batches.length ? (
          <MessageFlow
            key={page.id}
            nonce={randomUUID()}
            page={{ id: page.id, name: page.name }}
            batches={batches}
            last={last}
            icons={{
              own: <Pencil className={small} aria-hidden />,
              no: <CalendarX2 className={small} aria-hidden />,
              time: <Clock className={small} aria-hidden />,
              extra: <CalendarPlus className={small} aria-hidden />,
              hol: <CalendarRange className={small} aria-hidden />,
              last: <RotateCcw className="mt-0.5 size-5 shrink-0 text-brand" aria-hidden />,
              go: <ChevronRight className="size-5 shrink-0 text-ink-3" aria-hidden />,
            }}
            // F4 (A12): an address that names a choice opens right there; any other opens on the five choices.
            kind={q.kind === "cancel" ? "no" : q.kind === "holiday" ? "hol" : q.kind === "own" ? "own" : null}
            batch={first!}
            date={q.date && isIsoDate(q.date) && q.date >= today && q.date <= addDays(today, AHEAD_DAYS) ? q.date : undefined}
            today={today}
            locale={locale}
          />
        ) : (
          <section className="space-y-3 rounded-card bg-surface p-4 shadow-card" data-testid="msg-no-batches">
            <h2 className="font-display text-h2 text-ink">{t("noBatchesTitle")}</h2>
            <p className="text-body text-ink-2">{t("noBatchesTip")}</p>
            <Button asChild>
              <Link href="/host/batches/new" prefetch={false}>{t("noBatchesCta")}</Link>
            </Button>
          </section>
        )}
        {offer && (
          // Gone once she has picked what to say or has typed, before any code has loaded too.
          <div className="[main:has([name=say]:checked:not([value=own]))_&]:hidden [main:has([name=text]:not(:placeholder-shown))_&]:hidden">
            <ToolOffer tool="families_campaigns" from="message" title={to("families")} body={tx("ask.families_campaigns.body")} first="/host/families" target={page.id} />
          </div>
        )}
      </main>
    </>
  );
}

export default withWords("app/host/message/page", MessagePage);
