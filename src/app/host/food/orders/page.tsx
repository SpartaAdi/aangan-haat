import { ClipboardList, Download, Plus } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { EmptyState } from "@/components/aangan/EmptyState";
import { TopBar } from "@/components/aangan/TopBar";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/i18n/config";
import { dayDate } from "@/lib/attendance/format";
import { addDays, indiaToday } from "@/lib/attendance/rules";
import { loadFoodDay, loadMenu } from "@/lib/food/load";
import { chosenFoodPage } from "@/lib/food/page";
import { rupees } from "@/lib/food/rules";
import { cn } from "@/lib/utils";
import { deleteFoodOrder, setFoodOrderPaid, setFoodOrderStatus } from "../actions";
import { CopyShare } from "../CopyShare";
import { Back, card } from "../ui";

export const metadata = { title: "Orders" };
export const dynamic = "force-dynamic";

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const pill = "pressable inline-flex min-h-11 items-center rounded-chip border-[1.5px] px-3 text-body font-semibold";

/**
 * S11a Part D · her own order log for one day: the prep list (items summed), then each order with Ready · Collected ·
 * Paid. Orders came in on WhatsApp; Aangan only keeps her notes of them (180 days). Never public.
 */
export default async function OrdersPage({ searchParams }: { searchParams: Promise<{ d?: string; added?: string }> }) {
  const { supabase, page } = await chosenFoodPage("/host/food/orders");
  const sp = await searchParams;
  const today = indiaToday();
  const day = sp.d && DAY.test(sp.d) ? sp.d : today;
  const [t, locale, data, menu] = await Promise.all([getTranslations("food"), getLocale() as Promise<Locale>, loadFoodDay(supabase, page.id, day), loadMenu(supabase, page.id)]);
  const date = dayDate(day, locale);
  // S11a Part F: tiffins for that day (skips and pauses taken off) sit under the items, in the share text too.
  const lines = [...data.prep.map((p) => `• ${p.qty} × ${p.name}`), ...data.tiffin.filter((x) => x.count > 0).map((x) => `• ${x.count} × ${t("tiffinPrep", { plan: x.plan })}`)];
  const prepText = t("prepShare", { date, items: lines.join("\n") });
  const days = [
    { d: today, label: t("dayToday") },
    { d: addDays(today, 1), label: t("dayTomorrow") },
  ];
  return (
    <>
      <TopBar title={t("ordersTitle")} start={<Back href="/host/today" />} />
      <main className="step-enter mx-auto max-w-lg space-y-4 px-4 pt-2 pb-12">
        <h1 className="break-words font-display text-h1 text-ink">{t("ordersTitle")}</h1>

        <nav className="flex flex-wrap items-center gap-2" aria-label={t("pickupDate")}>
          {days.map((x) => (
            <Link
              key={x.d}
              href={`/host/food/orders?d=${x.d}`}
              prefetch={false}
              aria-current={x.d === day ? "date" : undefined}
              className={cn(pill, x.d === day ? "border-brand bg-brand-tint text-brand" : "border-ink-3/40 bg-surface text-ink")}
              data-testid={`day-${x.d === today ? "today" : "tomorrow"}`}
            >
              {x.label}
            </Link>
          ))}
          <form method="get" className="flex items-center gap-2">
            <input type="date" name="d" defaultValue={day} aria-label={t("pickupDate")} className="min-h-11 rounded-chip border-[1.5px] border-ink-3/40 bg-surface px-2 text-body text-ink" data-testid="day-pick" />
            <Button type="submit" variant="secondary" size="md">
              {t("showDay")}
            </Button>
          </form>
        </nav>

        {sp.added === "1" && (
          <p role="status" className="text-body font-semibold text-success-ink" data-testid="order-added">
            {t("saveOrder")} ✓
          </p>
        )}

        <section className={cn(card, "space-y-3")} data-testid="prep-list" aria-labelledby="prep-h">
          <h2 id="prep-h" className="break-words font-display text-h2 text-ink">{t("prepTitle", { date })}</h2>
          {data.prep.length === 0 && data.tiffin.length === 0 ? (
            <p className="text-body text-ink-2">{t("prepEmpty")}</p>
          ) : (
            <>
              <ul className="divide-y divide-line">
                {data.prep.map((p) => (
                  <li key={p.name} className="flex items-baseline justify-between gap-3 py-2" data-testid="prep-row">
                    <span className="min-w-0 break-words text-body text-ink">{p.name}</span>
                    <span className="shrink-0 font-display text-h2 text-ink tabular-nums" data-testid="prep-qty">{p.qty}</span>
                  </li>
                ))}
                {data.tiffin.map((x) => (
                  <li key={`tiffin-${x.plan}`} className="flex items-baseline justify-between gap-3 py-2" data-testid="prep-tiffin" data-n={x.count} data-off={x.off}>
                    <span className="min-w-0 break-words text-body text-ink">
                      {t("tiffinPrep", { plan: x.plan })}
                      {x.off > 0 && <span className="block text-small text-ink-2">{t("tiffinOff", { n: x.off })}</span>}
                    </span>
                    <span className="shrink-0 font-display text-h2 text-ink tabular-nums">{x.count}</span>
                  </li>
                ))}
              </ul>
              <CopyShare text={prepText} testId="prep-share" />
            </>
          )}
        </section>

        {menu.length === 0 ? (
          <EmptyState className="empty-cat-food" icon={<ClipboardList />} title={t("errNoMenu")} cta={{ label: t("addItem"), href: "/host/food/menu/item" }} />
        ) : (
          <Button asChild>
            <Link href={`/host/food/orders/new?d=${day}`} prefetch={false} data-testid="log-order">
              <Plus aria-hidden />
              {t("logOrder")}
            </Link>
          </Button>
        )}

        {data.orders.length === 0 ? (
          menu.length > 0 && <EmptyState className="empty-cat-food" icon={<ClipboardList />} title={t("ordersEmpty")} tips={[t("ordersEmptyTip1"), t("ordersEmptyTip2")]} />
        ) : (
          <ul className="space-y-2" data-testid="order-list">
            {data.orders.map((o) => (
              <li key={o.id} className={card} data-testid="order-row" data-status={o.status} data-paid={o.paid_method ? "1" : "0"}>
                <p className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0 break-words text-body-strong text-ink">
                    {o.name} · {o.tower}
                    {o.flat ? `-${o.flat}` : ""}
                  </span>
                  <span className="shrink-0 num-value text-h2 text-ink">{rupees(o.total)}</span>
                </p>
                <p className="mt-1 break-words text-body text-ink-2">{o.lines.map((l) => `${l.qty} × ${l.name}`).join(", ")}</p>
                {o.pickup_note && <p className="text-small text-ink-2">{o.pickup_note}</p>}
                <div className="mt-3 flex flex-wrap gap-2">
                  {(["ready", "collected"] as const).map((s) => {
                    const on = o.status === s || (s === "ready" && o.status === "collected");
                    return (
                      <form key={s} action={setFoodOrderStatus}>
                        <input type="hidden" name="order" value={o.id} />
                        <input type="hidden" name="d" value={day} />
                        <input type="hidden" name="status" value={o.status === s ? (s === "collected" ? "ready" : "open") : s} />
                        <button type="submit" aria-pressed={on} className={cn(pill, on ? "border-success bg-success/10 text-success-ink" : "border-ink-3/40 bg-surface text-ink")} data-testid={`order-${s}`}>
                          {on ? "✓ " : ""}
                          {t(s)}
                        </button>
                      </form>
                    );
                  })}
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2" data-testid="order-paid">
                  {o.paid_method ? (
                    <>
                      <span className="rounded-chip bg-success/10 px-2 py-1 text-small font-semibold text-success-ink">{t("paidVia", { method: t(`method.${o.paid_method}`) })}</span>
                      <form action={setFoodOrderPaid}>
                        <input type="hidden" name="order" value={o.id} />
                        <input type="hidden" name="d" value={day} />
                        <input type="hidden" name="method" value="" />
                        <button type="submit" className="pressable inline-flex min-h-11 items-center text-body font-semibold text-ink-2 underline underline-offset-4" data-testid="order-unpaid">
                          {t("undoPaid")}
                        </button>
                      </form>
                    </>
                  ) : (
                    <>
                      <span className="text-small font-semibold text-ink-2">{t("paid")}:</span>
                      {(["upi", "cash", "other"] as const).map((m) => (
                        <form key={m} action={setFoodOrderPaid}>
                          <input type="hidden" name="order" value={o.id} />
                          <input type="hidden" name="d" value={day} />
                          <input type="hidden" name="method" value={m} />
                          <button type="submit" className={cn(pill, "border-brand/40 bg-surface text-brand")} data-testid={`order-paid-${m}`}>
                            {t(`method.${m}`)}
                          </button>
                        </form>
                      ))}
                    </>
                  )}
                </div>
                <form action={deleteFoodOrder} className="mt-1">
                  <input type="hidden" name="order" value={o.id} />
                  <input type="hidden" name="d" value={day} />
                  <button type="submit" className="pressable inline-flex min-h-11 items-center text-small font-semibold text-danger underline underline-offset-4" data-testid="order-delete">
                    {t("deleteOrder")}
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}

        <p className="text-small text-ink-3">{t("paidNote")}</p>
        <form method="post" action="/host/food/orders/export">
          <Button type="submit" variant="secondary" data-testid="food-export">
            <Download aria-hidden />
            {t("export")}
          </Button>
        </form>
        <p className="text-small text-ink-3">{t("keptNote")}</p>
      </main>
    </>
  );
}
