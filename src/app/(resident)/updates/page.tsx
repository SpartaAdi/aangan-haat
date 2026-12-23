import { Ban, CalendarCheck, CalendarClock, CalendarX2, CheckCircle2, ChevronRight, MessageCircle } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AlertsPanel } from "@/components/aangan/alerts/AlertsPanel";
import { BackLink } from "@/components/aangan/BackLink";
import { EmptyState } from "@/components/aangan/EmptyState";
import { TopBar } from "@/components/aangan/TopBar";
import { MatchCards } from "@/components/aangan/updates/MatchCards";
import { ReadMarker } from "@/components/aangan/updates/ReadMarker";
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

/**
 * S8 · The parents' updates corner. Newest first, last 90 days, only about the caller's own linked children:
 * host messages, cancellations and one-day time changes, "marked present" lines, "Yes, that's us" cards.
 * Tap → the class screen. Unread = a dot; opening the screen marks everything read.
 */
export default async function UpdatesPage() {
  const account = await accountOrGuest();
  if (!account) redirect("/signin?next=/updates");
  const supabase = await createSupabaseServer();
  const [t, locale, data, tt, tu] = await Promise.all([
    getTranslations("updates"),
    getLocale() as Promise<Locale>,
    loadUpdates(supabase),
    getTranslations("myTrials"),
    supabase.rpc("my_trial_updates"),
  ]);
  // S10: trial answers (accepted with the address while it is shown, declined, expired) above the class updates.
  const trialUpdates = (tu.data ?? []) as Array<{ id: string; state: "accepted" | "declined" | "expired"; off?: boolean; at: string; batch: string; page: string; host: string | null; date: string; start: string; end: string; flat: string | null }>;
  const items = data?.items ?? [];
  const cards = data?.cards ?? [];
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
    k === "present" ? "bg-success/10 text-success-ink" : k === "cancel" ? "bg-danger/10 text-danger" : k === "time" ? "bg-warn/10 text-warn-ink" : "bg-brand-tint text-brand";

  return (
    <>
      <TopBar title={t("title")} start={<BackLink href="/activities" label={t("back")} />} />
      <main className="mx-auto max-w-lg space-y-4 px-4 pt-2 pb-32">
        <AlertsPanel mode={mode} publicKey={vapidPublicKey()} invite={items.length > 0} child={firstChild} />
        {cards.length > 0 && <MatchCards cards={cards} />}
        {trialUpdates.length > 0 && (
          <ul className="space-y-2" data-testid="trial-updates">
            {trialUpdates.map((x) => {
              const host = x.host ?? tt("theHost");
              // S13g1: an accepted trial whose class is cancelled says so here too, for people with alerts off.
              const good = x.state === "accepted" && !x.off;
              const I = good ? CalendarCheck : CalendarX2;
              return (
                <li key={x.id}>
                  <Link href="/activities" prefetch={false} className="pressable flex min-h-16 items-start gap-3 rounded-card bg-surface p-4 shadow-card" data-testid="trial-update" data-state={x.off ? "off" : x.state}>
                    <span aria-hidden className={cn("grid size-10 shrink-0 place-items-center rounded-pill", good ? "bg-success/10 text-success-ink" : x.off ? "bg-warn/10 text-warn-ink" : "bg-chip-neutral text-ink-3")}>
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
        {items.length === 0 && cards.length === 0 && trialUpdates.length === 0 ? (
          <EmptyState icon={<MessageCircle />} title={t("emptyTitle")} tips={[t("emptyTip1"), t("emptyTip2")]} cta={{ label: t("emptyCta"), href: "/activities" }} />
        ) : (
          <ul className="space-y-2" data-testid="updates-list">
            {items.map((i, n) => {
              const I = Icon(i.k);
              return (
                <li key={`${i.k}-${i.e}-${i.at}-${n}`}>
                  <Link
                    href={`/activities/${i.e}`}
                    prefetch={false}
                    className="pressable flex min-h-16 items-start gap-3 rounded-card bg-surface p-4 shadow-card"
                    data-testid="update-item"
                    data-kind={i.k}
                    data-unread={i.unread ? "1" : "0"}
                  >
                    <span aria-hidden className={cn("grid size-10 shrink-0 place-items-center rounded-pill", tint(i.k))}>
                      <I className="size-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block whitespace-pre-line break-words text-body text-ink" data-testid="update-text">{line(i)}</span>
                      <span className="mt-0.5 block break-words text-small text-ink-3">
                        {[i.k === "message" ? i.class : null, dayDate(istDay(i.at), locale)].filter(Boolean).join(" · ")}
                      </span>
                    </span>
                    {i.unread && <span className="mt-2 size-2.5 shrink-0 rounded-pill bg-brand" aria-label={t("new")} data-testid="update-dot" />}
                    <ChevronRight className="mt-2 size-5 shrink-0 text-ink-3" aria-hidden />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
        {items.some((i) => i.unread) && <ReadMarker />}
      </main>
    </>
  );
}
