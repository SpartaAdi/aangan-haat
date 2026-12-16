import { IndianRupee } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { EmptyState } from "@/components/aangan/EmptyState";
import { TopBar } from "@/components/aangan/TopBar";
import type { Locale } from "@/i18n/config";
import { dayMonth } from "@/lib/attendance/format";
import { loadFoodUnpaid } from "@/lib/food/load";
import { chosenFoodPage } from "@/lib/food/page";
import { rupees } from "@/lib/food/rules";
import { cn } from "@/lib/utils";
import { UpiCard } from "../../fees/UpiCard";
import { setFoodOrderPaid } from "../actions";
import { CopyShare } from "../CopyShare";
import { Back, card } from "../ui";

export const metadata = { title: "Payments" };
export const dynamic = "force-dynamic";

const pill = "pressable inline-flex min-h-11 items-center rounded-chip border-[1.5px] border-brand/40 bg-surface px-3 text-body font-semibold text-brand";

/**
 * S11a Part D · Payments: orders not marked paid in the last 30 days, each with a ready WhatsApp message asking for
 * the money by UPI to her own ID (locked rule 5: Aangan never touches money; "Paid" is her own record).
 */
export default async function FoodPaymentsPage() {
  const { supabase, page } = await chosenFoodPage("/host/food/payments");
  const [t, locale, rows, upi] = await Promise.all([
    getTranslations("food"),
    getLocale() as Promise<Locale>,
    loadFoodUnpaid(supabase, page.id),
    supabase.rpc("food_upi", { p_business: page.id }).then((r) => (typeof r.data === "string" ? r.data : null)),
  ]);
  return (
    <>
      <TopBar title={t("payTitle")} start={<Back href="/host/today" />} />
      <main className="step-enter mx-auto max-w-lg space-y-4 px-4 pt-2 pb-12">
        <h1 className="break-words font-display text-h1 text-ink">{t("payTitle")}</h1>
        <p className="text-body text-ink-2">{t("payIntro")}</p>
        <UpiCard pageId={page.id} upi={upi} />
        {rows.length === 0 ? (
          <EmptyState icon={<IndianRupee />} title={t("payEmpty")} tips={[t("payEmptyTip")]} cta={{ label: t("ordersTitle"), href: "/host/food/orders" }} />
        ) : (
          <ul className="space-y-2" data-testid="unpaid-list">
            {rows.map((o) => {
              const date = dayMonth(o.pickup_on, locale);
              const vars = { name: o.name, page: page.name, date, total: rupees(o.total) };
              const text = upi ? t("payAskText", { ...vars, upi }) : t("payAskTextNoUpi", vars);
              return (
                <li key={o.id} className={cn(card, "space-y-2")} data-testid="unpaid-row">
                  <p className="flex items-baseline justify-between gap-3">
                    <span className="min-w-0 break-words text-body-strong text-ink">
                      {o.name} · {o.tower}
                    </span>
                    <span className="shrink-0 font-display text-h2 text-ink">{rupees(o.total)}</span>
                  </p>
                  <p className="break-words text-small text-ink-2">
                    {date} · {o.lines.map((l) => `${l.qty} × ${l.name}`).join(", ")}
                  </p>
                  <CopyShare text={text} testId="pay-ask" />
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-small font-semibold text-ink-2">{t("paid")}:</span>
                    {(["upi", "cash", "other"] as const).map((m) => (
                      <form key={m} action={setFoodOrderPaid}>
                        <input type="hidden" name="order" value={o.id} />
                        <input type="hidden" name="from" value="payments" />
                        <input type="hidden" name="method" value={m} />
                        <button type="submit" className={pill} data-testid={`pay-paid-${m}`}>
                          {t(`method.${m}`)}
                        </button>
                      </form>
                    ))}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        <p className="text-small text-ink-3">{t("paidNote")}</p>
      </main>
    </>
  );
}
