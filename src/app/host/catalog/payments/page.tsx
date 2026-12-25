import { IndianRupee } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { EmptyState } from "@/components/aangan/EmptyState";
import { TopBar } from "@/components/aangan/TopBar";
import { SideSwitch } from "@/components/aangan/WorkSwitch";
import type { Locale } from "@/i18n/config";
import { dayMonth } from "@/lib/attendance/format";
import { loadCatalogUnpaid } from "@/lib/catalog/load";
import { chosenCatalogPage } from "@/lib/catalog/page";
import { loadMyUpis, sameUpiFor } from "@/lib/host/upi";
import { rupees } from "@/lib/food/rules";
import { cn } from "@/lib/utils";
import { UpiCard } from "../../fees/UpiCard";
import { CopyShare } from "../../food/CopyShare";
import { Back, card } from "../../food/ui";
import { setCatalogJobPaid } from "../actions";

export const metadata = { title: "Payments" };
export const dynamic = "force-dynamic";

const pill = "pressable inline-flex min-h-11 items-center rounded-card border-[1.5px] border-line bg-surface px-3 text-body font-semibold text-ink";

/**
 * S11b Part 5 · Payments: jobs / orders not marked paid in the last 30 days, each with a ready WhatsApp message asking
 * for the money by UPI to her own ID (locked rule 5: Aangan never touches money; "Paid" is her own record).
 */
export default async function CatalogPaymentsPage() {
  const { supabase, page, kind } = await chosenCatalogPage("/host/catalog/payments");
  const [t, tf, locale, rows, upi, upis] = await Promise.all([
    getTranslations("catalog"),
    getTranslations("food"),
    getLocale() as Promise<Locale>,
    loadCatalogUnpaid(supabase, page.id),
    supabase.rpc("food_upi", { p_business: page.id }).then((r) => (typeof r.data === "string" ? r.data : null)),
    loadMyUpis(supabase),
  ]);
  return (
    <>
      <TopBar main title={tf("payTitle")} start={<Back href="/host/today" />} />
      <main className="step-enter mx-auto max-w-lg space-y-4 px-4 pt-2 pb-12">
        <SideSwitch door="pay" at={page.id} />
        <p className="text-body text-ink-2">{t("payIntro", { kind })}</p>
        <UpiCard pageId={page.id} upi={upi} same={sameUpiFor(upis, page.id)} />
        {rows.length === 0 ? (
          <EmptyState className={kind === "made" ? "empty-cat-made" : "empty-cat-services"} icon={<IndianRupee />} title={tf("payEmpty")} tips={[t("payEmptyTip", { kind })]} cta={{ label: t("logTitle", { kind }), href: "/host/catalog/jobs" }} />
        ) : (
          <ul className="space-y-2" data-testid="catalog-unpaid">
            {rows.map((j) => {
              const vars = { name: j.name, page: page.name, date: dayMonth(j.on, locale), total: rupees(j.total) };
              return (
                <li key={j.id} className={cn(card, "space-y-2")} data-testid="catalog-unpaid-row">
                  <p className="flex items-baseline justify-between gap-3">
                    <span className="min-w-0 break-words text-body-strong text-ink">
                      {j.name} · {j.tower}
                    </span>
                    <span className="shrink-0 num-value text-h2 text-ink">{rupees(j.total)}</span>
                  </p>
                  <p className="break-words text-small text-ink-2">
                    {vars.date} · {j.lines.map((l) => `${l.qty} × ${l.name}`).join(", ")}
                  </p>
                  <CopyShare text={upi ? t("payAskText", { ...vars, upi }) : t("payAskTextNoUpi", vars)} testId="catalog-pay-ask" />
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-small font-semibold text-ink-2">{tf("markPaid")}:</span>
                    {(["upi", "cash", "other"] as const).map((m) => (
                      <form key={m} action={setCatalogJobPaid}>
                        <input type="hidden" name="job" value={j.id} />
                        <input type="hidden" name="from" value="payments" />
                        <input type="hidden" name="method" value={m} />
                        <button type="submit" className={pill} data-testid={`catalog-pay-${m}`}>
                          {tf(`method.${m}`)}
                        </button>
                      </form>
                    ))}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        <p className="text-small text-ink-3">{tf("paidNote")}</p>
      </main>
    </>
  );
}
