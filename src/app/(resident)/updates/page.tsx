import { Ban, CalendarClock, CheckCircle2, ChevronRight, MessageCircle } from "lucide-react";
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
  const [t, locale, data] = await Promise.all([getTranslations("updates"), getLocale() as Promise<Locale>, loadUpdates(supabase)]);
  const items = data?.items ?? [];
  const cards = data?.cards ?? [];
  const mode = pushMode();
  const firstChild = items.find((i) => i.child)?.child ?? null;

  const line = (i: UpdateItem): string => {
    const date = i.d ? dayDate(i.d, locale) : "";
    const child = i.child?.trim() || t("yourChild");
    switch (i.k) {
      case "present":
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
    k === "present" ? "bg-success/10 text-success-ink" : k === "cancel" ? "bg-danger/10 text-danger" : k === "time" ? "bg-cat-food-tint text-cat-food-ink" : "bg-brand-tint text-brand";

  return (
    <>
      <TopBar title={t("title")} start={<BackLink href="/activities" label={t("back")} />} />
      <main className="mx-auto max-w-lg space-y-4 px-4 pt-2 pb-32">
        <AlertsPanel mode={mode} publicKey={vapidPublicKey()} invite={items.length > 0} child={firstChild} />
        {cards.length > 0 && <MatchCards cards={cards} />}
        {items.length === 0 && cards.length === 0 ? (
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
                    {i.unread && <span className="mt-2 size-2.5 shrink-0 rounded-pill bg-danger" aria-label={t("new")} data-testid="update-dot" />}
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
