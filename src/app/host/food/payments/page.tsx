import { IndianRupee } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { EmptyState } from "@/components/aangan/EmptyState";
import { TopBar } from "@/components/aangan/TopBar";
import { SideSwitch } from "@/components/aangan/WorkSwitch";
import type { Locale } from "@/i18n/config";
import { dayMonth } from "@/lib/attendance/format";
import { loadFoodUnpaid, loadTiffinDues } from "@/lib/food/load";
import { chosenFoodPage } from "@/lib/food/page";
import { rupees } from "@/lib/food/rules";
import { cn } from "@/lib/utils";
import { loadMyUpis, sameUpiFor } from "@/lib/host/upi";
import { UpiCard } from "../../fees/UpiCard";
import { setFoodOrderPaid } from "../actions";
import { setDuePaid } from "../tiffin-actions";
import { CopyShare } from "../CopyShare";
import { Back, card } from "../ui";

export const metadata = { title: "Payments" };
export const dynamic = "force-dynamic";

const pill = "pressable inline-flex min-h-11 items-center rounded-card border-[1.5px] border-line bg-surface px-3 text-body font-semibold text-ink";

/**
 * S11a Part D · Payments: orders not marked paid in the last 30 days, each with a ready WhatsApp message asking for
 * the money by UPI to her own ID (locked rule 5: Aangan never touches money; "Paid" is her own record).
 */
export default async function FoodPaymentsPage() {
  const { supabase, page } = await chosenFoodPage("/host/food/payments");
  const [t, locale, rows, upi, dues, upis] = await Promise.all([
    getTranslations("food"),
    getLocale() as Promise<Locale>,
    loadFoodUnpaid(supabase, page.id),
    supabase.rpc("food_upi", { p_business: page.id }).then((r) => (typeof r.data === "string" ? r.data : null)),
    loadTiffinDues(supabase, page.id),
    loadMyUpis(supabase),
  ]);
  const monthName = (m: string) => new Intl.DateTimeFormat(locale === "hi" ? "hi-IN" : "en-IN", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${m}T00:00:00Z`));
  return (
    <>
      <TopBar main title={t("payTitle")} start={<Back href="/host/today" />} />
      <main className="step-enter mx-auto max-w-lg space-y-4 px-4 pt-2 pb-12">
        <SideSwitch door="pay" at={page.id} />
        <p className="text-body text-ink-2">{t("payIntro")}</p>
        <UpiCard pageId={page.id} upi={upi} same={sameUpiFor(upis, page.id)} />
        {/* S11a Part F: tiffin dues, one row per subscriber per month (Q2), marked paid like orders and class fees. */}
        {dues.length > 0 && (
          <section className="space-y-2" aria-labelledby="dues-h" data-testid="dues">
            <h2 id="dues-h" className="font-display text-h2 text-ink">{t("duesTitle")}</h2>
            <p className="text-small text-ink-2">{t("duesNote")}</p>
            <ul className="space-y-2">
              {dues.map((d) => {
                const month = monthName(d.month);
                const vars = { name: d.name ?? "", page: page.name, month, total: rupees(d.amount) };
                return (
                  <li key={d.id} className={cn(card, "space-y-2")} data-testid="due-row">
                    <p className="flex items-baseline justify-between gap-3">
                      <span className="min-w-0 break-words text-body-strong text-ink">
                        {d.name ? `${d.name} · ${d.tower}` : t("removedCustomer")}
                      </span>
                      <span className="shrink-0 num-value text-h2 text-ink">{rupees(d.amount)}</span>
                    </p>
                    <p className="break-words text-small text-ink-2">{t("dueLine", { plan: d.plan, month })}</p>
                    {d.name && <CopyShare text={upi ? t("dueAskText", { ...vars, upi }) : t("dueAskTextNoUpi", vars)} testId="due-ask" />}
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-small font-semibold text-ink-2">{t("markPaid")}:</span>
                      {(["upi", "cash", "other"] as const).map((m) => (
                        <form key={m} action={setDuePaid}>
                          <input type="hidden" name="due" value={d.id} />
                          <input type="hidden" name="method" value={m} />
                          <button type="submit" className={pill} data-testid={`due-paid-${m}`}>
                            {t(`method.${m}`)}
                          </button>
                        </form>
                      ))}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        )}
        {rows.length === 0 && dues.length > 0 ? null : rows.length === 0 ? (
          <EmptyState className="empty-cat-food" icon={<IndianRupee />} title={t("payEmpty")} tips={[t("payEmptyTip")]} cta={{ label: t("ordersTitle"), href: "/host/food/orders" }} />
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
                    <span className="shrink-0 num-value text-h2 text-ink">{rupees(o.total)}</span>
                  </p>
                  <p className="break-words text-small text-ink-2">
                    {date} · {o.lines.map((l) => `${l.qty} × ${l.name}`).join(", ")}
                  </p>
                  <CopyShare text={text} testId="pay-ask" />
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-small font-semibold text-ink-2">{t("markPaid")}:</span>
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
