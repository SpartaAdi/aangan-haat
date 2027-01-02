import { withWords } from "@/i18n/words";
import { Ban, CalendarCheck, CalendarClock, CalendarX2, CheckCircle2, ChevronDown, ChevronRight, MessageCircle } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AlertsPanel } from "@/components/aangan/alerts/AlertsPanel";
import { BackLink } from "@/components/aangan/BackLink";
import { EmptyState } from "@/components/aangan/EmptyState";
import { TopBar } from "@/components/aangan/TopBar";
import { MatchCards } from "@/components/aangan/updates/MatchCards";
import { ReadMarker } from "@/components/aangan/updates/ReadMarker";
import { FeeRows } from "@/components/aangan/day/FeeRows";
import { SeeMore } from "@/components/aangan/SeeMore";
import { loadMyDay } from "@/lib/day/load";
import { feeLines } from "@/lib/day/rules";
import type { Locale } from "@/i18n/config";
import { dayDate } from "@/lib/attendance/format";
import { accountOrGuest } from "@/lib/auth/guard";
import { timeRange } from "@/lib/host/timings";
import { pushMode, vapidPublicKey } from "@/lib/push/config";
import { createSupabaseServer } from "@/lib/supabase/server";
import { loadUpdates, type UpdateItem } from "@/lib/updates/load";
import { cn } from "@/lib/utils";

export const metadata = { title: "Updates" };

/** The India date of a moment ("2026-12-11"). */
const istDay = (at: string) => new Date(Date.parse(at) + 330 * 60_000).toISOString().slice(0, 10);
export const dynamic = "force-dynamic";

/** Days of "present" before "Older". */
const FIRST_DAYS = 3;

/**
 * S8 · The parents' updates corner. Newest first, last 90 days, only about the caller's own linked children:
 * host messages, cancellations and one-day time changes, "marked present" lines, "Yes, that's us" cards.
 * Tap → the class screen. Unread = a dot; opening the screen marks everything read.
 * R3b: what needs the parent first ("Is that you?", a fee that is due), then the news, each on its own; "marked present"
 * takes one line per day. A cancelled class, a new time or a host's message is never folded away.
 */
async function UpdatesPage() {
  const account = await accountOrGuest();
  if (!account) redirect("/signin?next=/updates");
  const supabase = await createSupabaseServer();
  const [t, locale, data, tt, tu, day] = await Promise.all([
    getTranslations("updates"),
    getLocale() as Promise<Locale>,
    loadUpdates(supabase),
    getTranslations("myTrials"),
    supabase.rpc("my_trial_updates"),
    loadMyDay(supabase),
  ]);
  // S10: trial answers (accepted with the address while it is shown, declined, expired) above the class updates.
  const trialUpdates = (tu.data ?? []) as Array<{ id: string; state: "accepted" | "declined" | "expired"; off?: boolean; at: string; batch: string; page: string; host: string | null; date: string; start: string; end: string; flat: string | null }>;
  const items = data?.items ?? [];
  const cards = data?.cards ?? [];
  /** "Present" belongs to the day of the class, also when the host marks it later. */
  const dayOf = (i: UpdateItem) => i.d ?? istDay(i.at);
  const news = items.filter((i) => i.k !== "present");
  const days = new Map<string, UpdateItem[]>();
  for (const i of items) if (i.k === "present") days.set(dayOf(i), [...(days.get(dayOf(i)) ?? []), i]);
  const present = [...days].sort((a, b) => b[0].localeCompare(a[0]));
  const older = present.slice(FIRST_DAYS);
  const olderNew = older.flatMap(([, of]) => of).filter((i) => i.unread).length;
  const todo = cards.length > 0 || feeLines(day).length > 0;
  const names = new Intl.ListFormat(locale === "hi" ? "hi" : "en-GB", { type: "conjunction" });
  const mode = pushMode();
  const firstChild = items.find((i) => i.child)?.child ?? null;

  const line = (i: UpdateItem): string => {
    const date = i.d ? dayDate(i.d, locale) : "";
    const child = i.child?.trim() || t("yourChild");
    switch (i.k) {
      case "present":
        // S13c: a second class says its own time (t2–t3), so two marks on one day read apart.
        if (i.t2) return t("presentSlot", { child, class: i.class, slot: timeRange(i.t2, i.t3 ?? undefined), time: timeRange(i.t1 ?? undefined) });
        return t("present", { child, class: i.class, time: timeRange(i.t1 ?? undefined), date });
      case "time":
        return t("time", { class: i.class, date, time: timeRange(i.t1 ?? undefined, i.t2 ?? undefined), usual: timeRange(i.t3 ?? undefined, i.t4 ?? undefined) });
      case "cancel":
        return t("cancel", { class: i.class, date });
      default:
        return i.body ?? "";
    }
  };
  const Icon = (k: UpdateItem["k"]) => (k === "present" ? CheckCircle2 : k === "time" ? CalendarClock : k === "cancel" ? Ban : MessageCircle);
  const tint = (k: UpdateItem["k"]) =>
    k === "present" ? "bg-success-tint text-success-ink" : k === "cancel" ? "bg-danger-tint text-danger" : k === "time" ? "bg-wait text-warn-ink" : "bg-brand-tint text-brand";

  const item = (i: UpdateItem, n: number) => {
    const I = Icon(i.k);
    return (
      <li key={`${i.k}-${i.e}-${i.at}-${n}`}>
        <Link href={`/activities/${i.e}`} prefetch={false} className="pressable flex min-h-16 items-start gap-3 py-3.5" data-testid="update-item" data-kind={i.k} data-unread={i.unread ? "1" : "0"}>
          <span aria-hidden className={cn("grid size-10 shrink-0 place-items-center rounded-pill", tint(i.k))}>
            <I className="size-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block whitespace-pre-line break-words text-body text-ink" data-testid="update-text">{line(i)}</span>
            <span className="mt-0.5 block break-words text-small text-ink-2">{[i.k === "message" ? i.class : null, dayDate(i.k === "present" ? dayOf(i) : istDay(i.at), locale)].filter(Boolean).join(" · ")}</span>
          </span>
          {i.unread && <span className="mt-2 size-2.5 shrink-0 rounded-pill bg-brand" aria-label={t("new")} data-testid="update-dot" />}
          <ChevronRight className="mt-2 size-5 shrink-0 text-ink-3" aria-hidden />
        </Link>
      </li>
    );
  };
  /** One day: its only line, or one line that opens. */
  const dayRow = ([d, of]: [string, UpdateItem[]]) =>
    of.length === 1 ? (
      item(of[0]!, 0)
    ) : (
      <li key={d}>
        <details className="group" data-testid="present-day" data-day={d}>
          <summary className="pressable flex min-h-16 cursor-pointer list-none items-start gap-3 py-3.5 [&::-webkit-details-marker]:hidden">
            <span aria-hidden className={cn("grid size-10 shrink-0 place-items-center rounded-pill", tint("present"))}>
              <CheckCircle2 className="size-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block break-words text-body text-ink">{t("presentDay", { names: names.format([...new Set(of.map((i) => i.child?.trim() || t("yourChild")))]), n: of.length })}</span>
              <span className="mt-0.5 block text-small text-ink-2">{dayDate(d, locale)}</span>
            </span>
            {of.some((i) => i.unread) && <span className="mt-2 size-2.5 shrink-0 rounded-pill bg-brand" aria-label={t("new")} data-testid="update-dot" />}
            <ChevronDown className="mt-2 size-5 shrink-0 text-ink-3 transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none" aria-hidden />
          </summary>
          <ul className="lines mb-2 rounded-card bg-surface px-3 shadow-card">{of.map(item)}</ul>
        </details>
      </li>
    );
  const head = "font-display text-h2 text-ink";

  return (
    <>
      <TopBar title={t("title")} start={<BackLink href="/activities" label={t("back")} />} />
      <main className="mx-auto max-w-lg space-y-4 px-4 pt-2 pb-32">
        {todo && (
          <section className="space-y-2" aria-labelledby="todo-h" data-testid="updates-todo">
            <h2 id="todo-h" className={head}>{t("todo")}</h2>
            {cards.length > 0 && <MatchCards cards={cards} />}
            {day && <FeeRows day={day} locale={locale} />}
          </section>
        )}
        <AlertsPanel mode={mode} publicKey={vapidPublicKey()} invite={items.length > 0} child={firstChild} />
        {trialUpdates.length + news.length > 0 && <h2 className={cn(head, "pt-1")}>{t("news")}</h2>}
        {trialUpdates.length > 0 && (
          <ul className="lines" data-testid="trial-updates">
            {trialUpdates.map((x) => {
              const host = x.host ?? tt("theHost");
              // S13g1: an accepted trial whose class is cancelled says so here too, for people with alerts off.
              const good = x.state === "accepted" && !x.off;
              const I = good ? CalendarCheck : CalendarX2;
              return (
                <li key={x.id}>
                  <Link href="/activities" prefetch={false} className="pressable flex min-h-16 items-start gap-3 py-3.5" data-testid="trial-update" data-state={x.off ? "off" : x.state}>
                    <span aria-hidden className={cn("grid size-10 shrink-0 place-items-center rounded-pill", good ? "bg-success-tint text-success-ink" : x.off ? "bg-wait text-warn-ink" : "bg-chip-neutral text-ink-3")}>
                      <I className="size-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block break-words text-body text-ink">{x.off ? tt("off") : tt(x.state, { host })}</span>
                      <span className="mt-0.5 block break-words text-small text-ink-2">
                        {x.batch} · {dayDate(x.date, locale)} · {timeRange(x.start, x.end)}
                      </span>
                      {x.flat && <span className="mt-0.5 block break-words text-small font-semibold text-ink" data-testid="trial-update-address">{tt("address", { flat: x.flat })}</span>}
                    </span>
                    <ChevronRight className="mt-2 size-5 shrink-0 text-ink-3" aria-hidden />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
        {items.length === 0 && !todo && trialUpdates.length === 0 && (
          <EmptyState icon={<MessageCircle />} title={t("emptyTitle")} tips={[t("emptyTip1"), t("emptyTip2")]} cta={{ label: t("emptyCta"), href: "/activities" }} />
        )}
        {news.length > 0 && <ul className="lines" data-testid="updates-list">{news.map(item)}</ul>}
        {present.length > 0 && (
          <section aria-labelledby="present-h" data-testid="updates-present">
            <h2 id="present-h" className={cn(head, "pt-1")}>{t("presentTitle")}</h2>
            <ul className="lines">{present.slice(0, FIRST_DAYS).map(dayRow)}</ul>
            {older.length > 0 && (
              <SeeMore label={olderNew ? t("olderNew", { n: olderNew }) : t("older")} testId="present-older">
                <ul className="lines">{older.map(dayRow)}</ul>
              </SeeMore>
            )}
          </section>
        )}
        {items.some((i) => i.unread) && <ReadMarker />}
      </main>
    </>
  );
}

export default withWords("app/(resident)/updates/page", UpdatesPage);
