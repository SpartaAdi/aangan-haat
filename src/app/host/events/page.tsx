import { withWords } from "@/i18n/words";
import { CalendarDays, ChevronRight } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BackLink } from "@/components/aangan/BackLink";
import { TopBar } from "@/components/aangan/TopBar";
import type { Locale } from "@/i18n/config";
import { accountOrGuest } from "@/lib/auth/guard";
import { eventPages, loadHostEvents } from "@/lib/events/load";
import { eventWhen, type HostEventRow } from "@/lib/events/rules";
import { usedTool } from "@/lib/host/features";

export const metadata = { title: "Your events" };
export const dynamic = "force-dynamic";

const add = "pressable inline-flex min-h-[52px] w-full items-center justify-center rounded-card bg-brand px-5 py-3 text-center text-body font-semibold text-white";

/** S13d1 · every event of her class and event pages: what's coming, then past and cancelled. Counts only here. */
async function HostEventsPage() {
  const account = await accountOrGuest();
  if (!account) redirect("/signin?as=host&next=/host/events");
  const pages = await eventPages();
  const back = account.profile.last_mode === "host" && !pages.every((p) => p.type === "event") ? "/host/more" : "/host";
  if (pages.length === 0) redirect("/host/more");
  const [lists, t, te, tl, tf, tc, locale] = await Promise.all([
    Promise.all(pages.map((p) => loadHostEvents(p.id))),
    getTranslations("events"),
    getTranslations("event"),
    getTranslations("listing"),
    getTranslations("families"),
    getTranslations("common"),
    getLocale() as Promise<Locale>,
    usedTool("events"),
  ]);
  const row = (e: HostEventRow) => (
    <li key={e.id}>
      <Link href={`/host/events/${e.id}`} prefetch={false} className="pressable flex min-h-14 items-center gap-3 py-3" data-testid="host-event">
        <span className="min-w-0 flex-1">
          <span className="block break-words text-body font-semibold text-ink">{e.name}</span>
          <span className="block break-words text-small text-ink-2">{te(`kind.${e.kind}`)} · {eventWhen(e, locale)}</span>
          <span className="block break-words text-small text-ink-2">
            {[
              e.status === "cancelled" ? te("cancelledTag") : null,
              e.people !== null ? t("total", { n: e.people }) : null,
              e.status === "on" && !e.over && e.seats !== null && e.people !== null ? (e.people >= e.seats ? te("full") : tl("seatsLeft", { count: e.seats - e.people })) : null,
            ].filter(Boolean).join(" · ")}
          </span>
        </span>
        <ChevronRight className="size-5 shrink-0 text-ink-3" aria-hidden />
      </Link>
    </li>
  );
  return (
    <>
      <TopBar main title={t("title")} start={<BackLink href={back} label={tc("back")} />} />
      <main className="step-enter mx-auto max-w-lg space-y-6 px-4 pt-2 pb-12" data-testid="host-events">
        {pages.map((p, i) => {
          const list = lists[i];
          const all = list?.events ?? [];
          const next = all.filter((e) => e.status === "on" && !e.over);
          const past = all.filter((e) => e.status !== "on" || e.over);
          return (
            <section key={p.id} className="space-y-3" data-testid="events-page">
              {pages.length > 1 && <h2 className="break-words font-display text-h2 text-ink">{p.name}</h2>}
              {list === undefined ? (
                <div role="alert" className="space-y-2 rounded-card bg-surface p-5 text-center shadow-card">
                  <p className="text-body text-ink">{tf("loadFailed")}</p>
                  <Link href="/host/events" prefetch={false} className="pressable inline-flex min-h-12 items-center rounded-card border-[1.5px] border-line px-4 text-body font-semibold text-ink">{tf("retry")}</Link>
                </div>
              ) : (
                <>
                  {next.length > 0 ? (
                    <ul className="divide-y divide-line rounded-card bg-surface px-4 shadow-card" data-testid="events-next">{next.map(row)}</ul>
                  ) : (
                    <div className="rounded-card bg-surface p-5 text-center shadow-card" data-testid="events-empty">
                      <CalendarDays className="mx-auto size-8 text-ink-3" aria-hidden />
                      <p className="mt-2 font-display text-h2 text-ink">{t("empty")}</p>
                      <p className="mt-1 text-body text-ink-2">{t("emptyTip")}</p>
                    </div>
                  )}
                  {list?.live ? (
                    <Link href={`/host/events/new?p=${p.id}`} prefetch={false} className={add} data-testid="event-add">{t("add")}</Link>
                  ) : (
                    <p className="break-words rounded-card bg-wait p-4 text-body text-ink" data-testid="events-not-live">{t("problem.page")}</p>
                  )}
                  {past.length > 0 && (
                    <details>
                      <summary className="pressable inline-flex min-h-11 cursor-pointer items-center text-body font-semibold text-brand underline underline-offset-4">{t("past", { n: past.length })}</summary>
                      <ul className="mt-1 divide-y divide-line rounded-card bg-surface px-4 shadow-card">{past.map(row)}</ul>
                    </details>
                  )}
                </>
              )}
            </section>
          );
        })}
      </main>
    </>
  );
}

export default withWords("app/host/events/page", HostEventsPage);
