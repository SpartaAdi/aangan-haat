import { withWords } from "@/i18n/words";
import { BarChart3, Download } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import { EmptyState } from "@/components/aangan/EmptyState";
import { TipCard } from "@/components/aangan/TipCard";
import { TopBar } from "@/components/aangan/TopBar";
import type { Locale } from "@/i18n/config";
import { indiaToday } from "@/lib/attendance/rules";
import { accountOrGuest } from "@/lib/auth/guard";
import { cardViews, lastMonth, summaryDue, summaryText, withPaymentsUnpaid, type CardView } from "@/lib/insights/cards";
import { insightWords, loadInsights, loadPaymentsUnpaid, loadTips, tipOfDay } from "@/lib/insights/load";
import { loadMyPage } from "@/lib/host/load";
import { createSupabaseServer } from "@/lib/supabase/server";
import { BackToPage } from "../BackToPage";
import { CopyShare } from "../food/CopyShare";

export const metadata = { title: "This month" };
export const dynamic = "force-dynamic";

const card = "rounded-card bg-surface p-4 shadow-card";
/** The Excel each page type already has (S7 fees, S11a orders, S11b jobs). Nothing new is exported. */
const EXCEL: Record<string, string> = { class: "/host/fees/export", food: "/host/food/orders/export", service: "/host/catalog/jobs/export", made: "/host/catalog/jobs/export" };

function Cards({ views }: { views: CardView[] }) {
  return (
    <ul className="grid gap-3" data-testid="insight-cards">
      {views.map((v) => (
        <li key={v.key} className={card} data-testid={`insight-${v.key}`}>
          {/* The number never wraps mid-way; a long item name may. */}
          <p className={v.key === "top" ? "break-words font-display text-h2 text-ink" : "font-display text-h1 leading-none tabular-nums whitespace-nowrap text-ink"} data-testid="insight-number">
            {v.number}
          </p>
          <p className="mt-1.5 break-words text-body text-ink-2">{v.sentence}</p>
          {v.compare && <p className="mt-0.5 break-words text-small text-ink-3">{v.compare}</p>}
        </li>
      ))}
    </ul>
  );
}

/**
 * S13a Part 2–3 · "How it's going" for the page she is working on (Q2: reached from Your page and from More; host
 * home keeps its 3 tiles). Server-rendered: every number comes from host_insights (her own records, computed on
 * read). On the 1st–7th, last month's summary sits on top with Copy / Share to WhatsApp and the page's Excel.
 */
async function InsightsPage() {
  const account = await accountOrGuest();
  if (!account) redirect("/signin?as=host&next=/host/insights");
  const supabase = await createSupabaseServer();
  const page = await loadMyPage(supabase);
  if (!page) redirect("/onboarding/host");
  const today = indiaToday();
  const showSummary = summaryDue(today) && page.type !== "event";
  const [t, locale, month, last, tips, unpaid] = await Promise.all([
    getTranslations("insights"),
    getLocale() as Promise<Locale>,
    page.type === "event" ? Promise.resolve(null) : loadInsights(supabase, page.id),
    showSummary ? loadInsights(supabase, page.id, lastMonth(today)) : Promise.resolve(null),
    loadTips(supabase, (await getLocale()) as Locale),
    loadPaymentsUnpaid(supabase, page),
  ]);
  // V2b (Q1): the "unpaid" card shows what Payments lists (last 30 days), the same number as the Today tile.
  const now = month && withPaymentsUnpaid(month, unpaid);
  const w = insightWords((k, v) => t(k as never, v as never), locale);
  const tip = tipOfDay(tips, today);
  const excel = EXCEL[page.type];

  return (
    <>
      <TopBar main title={t("title")} start={<BackToPage />} />
      <main className="step-enter mx-auto max-w-lg space-y-4 px-4 pt-2 pb-12">
        <p className="break-words text-small text-ink-3" data-testid="insights-page-name">{page.name}</p>

        {last && !last.empty && (
          <section className={`${card} space-y-3`} aria-labelledby="summary-h" data-testid="insights-summary">
            <h2 id="summary-h" className="font-display text-h2 text-ink">{t("summaryTitle", { month: w.month(last.month) })}</h2>
            <p className="text-small text-ink-2">{t("summaryNote")}</p>
            <ul className="space-y-1" data-testid="summary-lines">
              {cardViews(last, w, false).map((v) => (
                <li key={v.key} className="break-words text-body text-ink">
                  {v.sentence}: <span className="font-semibold">{v.number}</span>
                  {v.compare && <span className="text-ink-3"> ({v.compare})</span>}
                </li>
              ))}
            </ul>
            <CopyShare text={summaryText(page.name, last, w)} testId="summary" />
            {excel && (
              <form method="post" action={excel}>
                {page.type === "class" && <input type="hidden" name="m" value={last.month.slice(0, 7)} />}
                <button type="submit" className="pressable inline-flex min-h-11 items-center gap-2 text-body font-semibold text-brand underline underline-offset-4" data-testid="summary-excel">
                  <Download className="size-4" aria-hidden />
                  {t("excel")}
                </button>
              </form>
            )}
          </section>
        )}

        {page.type === "event" ? (
          <p className="text-body text-ink-2" data-testid="insights-event">{t("notForEvents")}</p>
        ) : !now || now.empty ? (
          <EmptyState icon={<BarChart3 />} title={t("empty")} tips={[t("emptyTip")]} />
        ) : (
          <>
            <p className="text-body text-ink-2">{t("intro", { month: w.month(now.month) })}</p>
            <Cards views={cardViews(now, w, true)} />
          </>
        )}

        {tip && <TipCard title={tip.title} body={tip.body} label={t("tipTitle")} />}
        <Link href="/host/tips" prefetch={false} className="pressable inline-flex min-h-11 items-center text-body font-semibold text-brand underline underline-offset-4" data-testid="see-all-tips">
          {t("seeAll")}
        </Link>
      </main>
    </>
  );
}

export default withWords("app/host/insights/page", InsightsPage);
