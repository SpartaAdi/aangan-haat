import { ChevronRight, Download, Plus, Users } from "lucide-react";
import { rangeText } from "@/lib/rules/age-range";
import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import { EmptyState } from "@/components/aangan/EmptyState";
import { TopBar } from "@/components/aangan/TopBar";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/i18n/config";
import { accountOrGuest } from "@/lib/auth/guard";
import { labelsFrom } from "@/lib/host/timings";
import { loadMyPage } from "@/lib/host/load";
import { batchWhen } from "@/lib/roster/format";
import { testToolsOn } from "@/lib/roster/invite";
import { loadBatches, loadStudentCount } from "@/lib/roster/load";
import { formatINR } from "@/lib/rules/format";
import { createSupabaseServer } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { BackToPage } from "../BackToPage";
import { RetentionTest } from "./RetentionTest";

export const metadata = { title: "Batches and students" };

/**
 * Batches and students (S5). Reached from Your page (moves under More when the host bar arrives in S6).
 * Class pages only. Every number here is computed from the database.
 */
export default async function BatchesPage() {
  const account = await accountOrGuest();
  if (!account) redirect("/signin?as=host&next=/host/batches");
  const supabase = await createSupabaseServer();
  const page = await loadMyPage(supabase);
  if (!page) redirect("/onboarding/host");
  if (page.type !== "class") redirect("/host");
  const [t, tw, locale, batches, students, removed, td] = await Promise.all([
    getTranslations("roster"),
    getTranslations("when"),
    getLocale() as Promise<Locale>,
    loadBatches(supabase, page.id),
    loadStudentCount(supabase, page.id),
    // S12a (Q3): a parent took back a child's details in the last 30 days: a count, never a name.
    supabase.rpc("host_children_removed").then((r) => (r.error ? 0 : Number(r.data ?? 0))),
    getTranslations("myData"),
  ]);
  const L = labelsFrom((k, v) => tw(k as never, v as never));

  return (
    <>
      <TopBar title={t("title")} start={<BackToPage />} />
      <main className="step-enter mx-auto max-w-lg space-y-4 px-4 pt-2 pb-12">
        <h1 className="font-display text-h1 text-ink">{t("title")}</h1>
        {removed > 0 && (
          <p className="rounded-card bg-chip-neutral p-3 text-small text-ink-2" data-testid="children-removed">
            {td("hostRemoved", { count: removed })}
          </p>
        )}
        {batches.length === 0 ? (
          <EmptyState icon={<Users />} title={t("emptyTitle")} tips={[t("tip1"), t("tip2"), t("tip3")]} cta={{ label: t("addBatch"), href: "/host/batches/new" }} />
        ) : (
          <>
            <ul className="space-y-3" data-testid="batch-list">
              {batches.map((b) => {
                const full = b.live >= b.capacity;
                return (
                  <li key={b.id}>
                    <Link href={`/host/batches/${b.id}`} prefetch={false} className="pressable flex items-center gap-3 rounded-card bg-surface p-4 shadow-card" data-testid="batch-card">
                      <div className="min-w-0 flex-1">
                        <p className="break-words text-body-strong text-ink">{b.name}</p>
                        <p className="mt-0.5 break-words text-small text-ink-2">
                          {batchWhen(b.days, b.start_time, b.end_time, L, b.day_times)} · {b.age_band === "adults" ? t("adults") : t("ages", { band: rangeText(b.age_band, b.age_band_to) })}
                        </p>
                        <p className="mt-1 text-small text-ink-3">
                          {b.fee_amount === 0 ? <span className="num-value text-h2 text-success-ink">{t("free")}</span> : <><span className="num-value text-h2 text-ink">{formatINR(b.fee_amount, locale)}</span> {t(`perCycle.${b.fee_cycle}`)}</>}
                        </p>
                        <p className={cn("mt-1 text-small font-semibold", full ? "text-warn-ink" : "text-success-ink")} data-testid="batch-seats">
                          {full ? t("full", { live: b.live, capacity: b.capacity }) : t("seats", { live: b.live, capacity: b.capacity, left: b.seats_left })}
                        </p>
                      </div>
                      <ChevronRight className="size-5 shrink-0 text-ink-3" aria-hidden />
                    </Link>
                  </li>
                );
              })}
            </ul>
            <Button asChild variant="secondary">
              <Link href="/host/batches/new" prefetch={false} data-testid="add-batch">
                <Plus aria-hidden />
                {t("addBatch")}
              </Link>
            </Button>
          </>
        )}

        {students > 0 && (
          // POST only (never prefetched or opened by a link preview); the route sends Cache-Control: no-store.
          <form method="post" action="/host/batches/export" className="space-y-1">
            <Button type="submit" variant="secondary" data-testid="export">
              <Download aria-hidden />
              {t("export")}
            </Button>
            <p className="text-small text-ink-3">{t("exportNote")}</p>
          </form>
        )}

        {testToolsOn() && <RetentionTest />}
      </main>
    </>
  );
}
