import { CalendarX2, Clock, Pencil } from "lucide-react";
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
  const [t, tw, locale, rows] = await Promise.all([
    getTranslations("roster"),
    getTranslations("when"),
    getLocale() as Promise<Locale>,
    loadRoster(supabase, page.id, batch.id, batch.days),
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
            {batchWhen(batch.days, batch.start_time, batch.end_time, L, batch.day_times)} · {batch.age_band === "adults" ? t("adults") : t("ages", { band: batch.age_band })}
          </p>
          <p className="mt-1 text-body text-ink-2">
            {batch.fee_amount === 0 ? <span className="font-display text-h2 text-ink">{t("free")}</span> : <><span className="font-display text-h2 text-ink">{formatINR(batch.fee_amount, locale)}</span> {t(`perCycle.${batch.fee_cycle}`)}</>}
          </p>
          {batch.fee_cycle === "monthly" && batch.fee_by_days && (
            <p className="text-small text-ink-2" data-testid="fee-plans-line">
              {Object.entries(batch.fee_by_days)
                .sort((a, b) => Number(a[0]) - Number(b[0]))
                .map(([n, f]) => t("planLine", { n: Number(n), fee: formatINR(f, locale) }))
                .join(" · ")}
            </p>
          )}
          <div className="mt-2 flex flex-wrap gap-x-5">
            <Link href={`/host/batches/${batch.id}/edit`} prefetch={false} className="pressable inline-flex min-h-11 items-center gap-2 text-body font-semibold text-brand underline underline-offset-4">
              <Pencil className="size-4" aria-hidden />
              {t("edit")}
            </Link>
            <Link href={`/host/batches/${batch.id}/time`} prefetch={false} className="pressable inline-flex min-h-11 items-center gap-2 text-body font-semibold text-brand underline underline-offset-4" data-testid="change-time-link">
              <Clock className="size-4" aria-hidden />
              {t("changeTimeOnce")}
            </Link>
            <Link href={`/host/batches/${batch.id}/time?cancel=1`} prefetch={false} className="pressable inline-flex min-h-11 items-center gap-2 text-body font-semibold text-brand underline underline-offset-4" data-testid="cancel-day-link">
              <CalendarX2 className="size-4" aria-hidden />
              {t("cancelOnce")}
            </Link>
          </div>
        </header>
        <RosterView
          batch={{ id: batch.id, name: batch.name, capacity: batch.capacity, live: batch.live, fee: batch.fee_amount, age_band: batch.age_band, days: batch.days }}
          rows={rows}
          locale={locale}
        />
      </main>
    </>
  );
}
