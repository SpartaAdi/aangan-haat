import { CalendarPlus, CalendarX2, ChevronRight, Clock, ListChecks, ListOrdered, Pencil } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { TopBar } from "@/components/aangan/TopBar";
import type { Locale } from "@/i18n/config";
import { accountOrGuest } from "@/lib/auth/guard";
import { labelsFrom } from "@/lib/host/timings";
import { loadMyPage } from "@/lib/host/load";
import { batchWhen } from "@/lib/roster/format";
import { loadBatch, loadRoster } from "@/lib/roster/load";
import { formatINR } from "@/lib/rules/format";
import { createSupabaseServer } from "@/lib/supabase/server";
import { BackToBatches } from "../BackToBatches";
import { RosterView } from "./RosterView";
import { loadFeatures } from "@/lib/host/features";
import { LevelsOffer, WaitlistOffer } from "@/components/aangan/OfferCard";
import { loadLevelsState } from "@/lib/levels/load";
import { levelsPath } from "@/lib/levels/rules";
import { loadWaitlistState } from "@/lib/waitlist/load";

export const metadata = { title: "Batch" };
export const dynamic = "force-dynamic";

/** One batch: who's in it, add students (paste / contacts / one by one), discounts, invites, archive. Host only. */
export default async function BatchPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const account = await accountOrGuest();
  if (!account) redirect(`/signin?as=host&next=/host/batches/${encodeURIComponent(id)}`);
  const supabase = await createSupabaseServer();
  const page = await loadMyPage(supabase);
  if (!page || page.type !== "class") redirect("/host");
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const batch = await loadBatch(supabase, page.id, id);
  if (!batch || !batch.active) notFound();
  const [t, tw, locale, rows, features, wait, thw, lv, tl] = await Promise.all([
    getTranslations("roster"),
    getTranslations("when"),
    getLocale() as Promise<Locale>,
    loadRoster(supabase, page.id, batch.id, batch.days),
    loadFeatures(),
    loadWaitlistState(supabase, batch.id),
    getTranslations("hostWaitlist"),
    loadLevelsState(batch.id),
    getTranslations("levels"),
  ]);
  const L = labelsFrom((k, v) => tw(k as never, v as never));

  return (
    <>
      <TopBar title={t("title")} start={<BackToBatches />} />
      {/* S7d: pb-28 = room for the pinned "Add students" bar; the host layout adds room for the host bar below it. */}
      <main className="step-enter mx-auto max-w-lg space-y-4 px-4 pt-2 pb-28">
        <header className="rounded-card bg-surface p-4 shadow-card">
          <h1 className="break-words font-display text-h1 text-ink">{batch.name}</h1>
          <p className="mt-1 break-words text-body text-ink-2">
            {batchWhen(batch.days, batch.start_time, batch.end_time, L, batch.day_times)} · {batch.age_band === "adults" ? t("adults") : t("ages", { band: batch.age_band.replace("-", "–") })}
          </p>
          <p className="mt-1 text-small text-ink-3">
            {batch.fee_amount === 0 ? <span className="num-value text-h2 text-success-ink">{t("free")}</span> : <><span className="num-value text-h2 text-ink">{formatINR(batch.fee_amount, locale)}</span> {t(`perCycle.${batch.fee_cycle}`)}</>}
          </p>
          {batch.fee_cycle === "monthly" && batch.fee_by_days && (
            <p className="text-small text-ink-2" data-testid="fee-plans-line">
              {Object.entries(batch.fee_by_days)
                .sort((a, b) => Number(a[0]) - Number(b[0]))
                .map(([n, f]) => t("planLine", { n: Number(n), fee: formatINR(f, locale) }))
                .join(" · ")}
            </p>
          )}
          {/* S9c E-4: three plain rows (icon · words · ›), each a full-width tap target, not a block of links. */}
          <ul className="mt-3 border-t border-line" data-testid="batch-actions">
            {[
              { href: `/host/batches/${batch.id}/edit`, icon: Pencil, label: t("edit"), testId: "edit-batch-link" },
              { href: `/host/batches/${batch.id}/time`, icon: Clock, label: t("changeTimeOnce"), testId: "change-time-link" },
              { href: `/host/batches/${batch.id}/time?cancel=1`, icon: CalendarX2, label: t("cancelOnce"), testId: "cancel-day-link" },
              // S10d Part B: an extra class on any date up to 60 days.
              { href: `/host/today/extra?batch=${batch.id}&more=1`, icon: CalendarPlus, label: t("extraClass"), testId: "extra-class-link" },
              // S13c run 2: the waitlist, with Scheduling On (Off: only while someone is still on it).
              ...(wait && (wait.on || wait.waiting > 0) ? [{ href: `/host/batches/${batch.id}/waitlist`, icon: ListOrdered, label: thw("row", { n: wait.waiting }), testId: "waitlist-link" }] : []),
              // S13b: levels, only with both switches On.
              ...(lv?.on ? [{ href: levelsPath(batch.id), icon: ListChecks, label: tl("row"), testId: "levels-link" }] : []),
            ].map(({ href, icon: I, label, testId }) => (
              <li key={testId} className="border-b border-line last:border-b-0">
                <Link href={href} prefetch={false} className="pressable flex min-h-12 items-center gap-3 py-2 text-body font-semibold text-brand" data-testid={testId}>
                  <I className="size-5 shrink-0" aria-hidden />
                  <span className="min-w-0 flex-1 break-words">{label}</span>
                  <ChevronRight className="size-5 shrink-0 text-ink-3" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </header>
        {wait?.offer && <WaitlistOffer batch={{ id: batch.id, name: batch.name }} back={`/host/batches/${batch.id}`} />}
        {!wait?.offer && lv?.offer && <LevelsOffer batch={batch.id} back={`/host/batches/${batch.id}`} />}
        <RosterView
          batch={{ id: batch.id, name: batch.name, capacity: batch.capacity, live: batch.live, fee: batch.fee_amount, age_band: batch.age_band, days: batch.days }}
          rows={rows}
          locale={locale}
          discounts={features.discounts}
        />
      </main>
    </>
  );
}
