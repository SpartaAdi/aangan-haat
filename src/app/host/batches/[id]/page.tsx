import { Pencil } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { TopBar } from "@/components/aangan/TopBar";
import type { Locale } from "@/i18n/config";
import { accountOrGuest } from "@/lib/auth/guard";
import { labelsFrom } from "@/lib/host/timings";
import { loadMyPage } from "@/lib/host/load";
import { batchWhen } from "@/lib/roster/format";
import { loadBatch, loadKnownStudents, loadRoster } from "@/lib/roster/load";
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
  const [t, tw, locale, rows, known] = await Promise.all([
    getTranslations("roster"),
    getTranslations("when"),
    getLocale() as Promise<Locale>,
    loadRoster(supabase, page.id, batch.id),
    loadKnownStudents(supabase, page.id),
  ]);
  const L = labelsFrom((k, v) => tw(k as never, v as never));

  return (
    <>
      <TopBar title={batch.name} start={<BackToBatches />} />
      <main className="step-enter mx-auto max-w-lg space-y-4 px-4 pt-2 pb-40">
        <header className="rounded-card bg-surface p-4 shadow-card">
          <h1 className="break-words font-display text-h1 text-ink">{batch.name}</h1>
          <p className="mt-1 break-words text-body text-ink-2">
            {batchWhen(batch.days, batch.start_time, batch.end_time, L)} · {batch.age_band === "adults" ? t("adults") : t("ages", { band: batch.age_band })}
          </p>
          <p className="mt-1 text-body text-ink-2">
            <span className="font-display text-h2 text-ink">{formatINR(batch.fee_amount, locale)}</span> {t(`perCycle.${batch.fee_cycle}`)}
          </p>
          <Link href={`/host/batches/${batch.id}/edit`} prefetch={false} className="pressable mt-2 inline-flex min-h-11 items-center gap-2 text-body font-semibold text-brand underline underline-offset-4">
            <Pencil className="size-4" aria-hidden />
            {t("edit")}
          </Link>
        </header>
        <RosterView
          batch={{ id: batch.id, name: batch.name, capacity: batch.capacity, live: batch.live, fee: batch.fee_amount, age_band: batch.age_band }}
          rows={rows}
          known={known.map((k) => ({ studentId: k.studentId, phone: k.phone, parentName: k.parentName, childName: k.childName, inThisBatch: k.batchIds.includes(batch.id) }))}
          locale={locale}
        />
      </main>
    </>
  );
}
