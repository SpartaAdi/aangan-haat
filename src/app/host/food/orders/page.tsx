import { withWords } from "@/i18n/words";
import { ClipboardList, Download, Plus } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { DateField } from "@/components/aangan/DateField";
import { EmptyState } from "@/components/aangan/EmptyState";
import { ModePill } from "@/components/aangan/ModePill";
import { NewTag } from "@/components/aangan/NewTag";
import { ToolOffer } from "@/components/aangan/tools/ToolOffer";
import { TopBar } from "@/components/aangan/TopBar";
import { WorkSwitch, workTitle } from "@/components/aangan/WorkSwitch";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/i18n/config";
import { dayDate } from "@/lib/attendance/format";
import { addDays, indiaToday } from "@/lib/attendance/rules";
import { loadFoodDay, loadMenu } from "@/lib/food/load";
import { chosenFoodPage } from "@/lib/food/page";
import { byPickup } from "@/lib/food/pickup";
import { loadFeatures, toolReason } from "@/lib/host/features";
import { cn } from "@/lib/utils";
import { CopyShare } from "../CopyShare";
import { OrderRow } from "../OrderRow";
import { MakeLine } from "../RecordRow";

export const metadata = { title: "Orders" };
export const dynamic = "force-dynamic";

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const chip = "pressable inline-flex min-h-11 items-center rounded-pill px-4 text-body font-semibold";
const quiet = "pressable inline-flex min-h-11 items-center gap-1.5 text-body font-semibold text-brand";

/**
 * S11a Part D, R2a · her own orders of one day, the second tab of a food host: the orders by pickup time, Collected in one
 * tap, and what to make. Orders came in on WhatsApp; Aangan only keeps her notes of them (180 days). Never public.
 */
async function OrdersPage({ searchParams }: { searchParams: Promise<{ d?: string; added?: string }> }) {
  const { account, supabase, page } = await chosenFoodPage("/host/food/orders");
  const sp = await searchParams;
  const today = indiaToday();
  const day = sp.d && DAY.test(sp.d) ? sp.d : today;
  const [t, to, tx, features, locale, title, data, menu] = await Promise.all([
    getTranslations("food"),
    getTranslations("orders"),
    getTranslations("extraTools"),
    loadFeatures(),
    getLocale() as Promise<Locale>,
    workTitle(),
    loadFoodDay(supabase, page.id, day),
    loadMenu(supabase, page.id),
  ]);
  // R4b: the same neighbour on five days in two weeks. Asked under the orders, never above them.
  const regular = await toolReason(features, "tiffin_list", page.id);
  const date = dayDate(day, locale);
  // S11a Part F: tiffins for that day (skips and pauses taken off) sit under the items, in the share text too.
  const lines = [...data.prep.map((p) => `• ${p.qty} × ${p.name}`), ...data.tiffin.filter((x) => x.count > 0).map((x) => `• ${x.count} × ${t("tiffinPrep", { plan: x.plan })}`)];
  const prepText = t("prepShare", { date, items: lines.join("\n") });
  const tomorrow = addDays(today, 1);
  const other = day !== today && day !== tomorrow;
  const groups = byPickup(data.orders);
  const chipLook = (on: boolean) => cn(chip, on ? "bg-brand text-white" : "bg-brand-tint text-lead-ink");
  return (
    <>
      <TopBar main title={title} action={<ModePill account={account} />} />
      <main className="tab-enter mx-auto max-w-lg space-y-5 px-4 pt-2 pb-12">
        <WorkSwitch at={page.id} />
        <nav className="flex flex-wrap items-start gap-2" aria-label={t("pickupDate")}>
          {[
            { d: today, label: t("dayToday"), key: "today" },
            { d: tomorrow, label: t("dayTomorrow"), key: "tomorrow" },
          ].map((x) => (
            <Link key={x.d} href={`/host/food/orders?d=${x.d}`} prefetch={false} aria-current={x.d === day ? "date" : undefined} className={chipLook(x.d === day)} data-testid={`day-${x.key}`}>
              {x.label}
            </Link>
          ))}
          <details className="group open:basis-full" open={other}>
            <summary className={cn(chipLook(other), "cursor-pointer list-none [&::-webkit-details-marker]:hidden")} data-testid="day-other">
              {other ? date : to("anotherDay")}
            </summary>
            <form method="get" className="mt-2 hidden flex-wrap items-center gap-2 group-open:flex">
              <DateField name="d" defaultValue={day} quick={false} required aria-label={t("pickupDate")} className="w-44 min-w-0 flex-auto" data-testid="day-pick" />
              <Button type="submit" variant="secondary" size="md">
                {t("showDay")}
              </Button>
            </form>
          </details>
        </nav>

        {sp.added === "1" && (
          <p role="status" className="text-body font-semibold text-success-ink" data-testid="order-added">
            {t("saveOrder")} ✓
          </p>
        )}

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

        {lines.length > 0 && (
          <section className="space-y-3 rounded-card bg-surface p-4 shadow-card" data-testid="prep-list" aria-labelledby="prep-h">
            <h2 id="prep-h" className="break-words font-display text-h2 text-ink">{t("prepTitle", { date })}</h2>
            <ul className="divide-y divide-line">
              {data.prep.map((p) => (
                <li key={p.name} className="flex items-baseline gap-3 py-2" data-testid="prep-row">
                  <span className="num-value min-w-8 text-h2 text-ink" data-testid="prep-qty">{p.qty}</span>
                  <span className="min-w-0 break-words text-body text-ink">{p.name}</span>
                </li>
              ))}
              {data.tiffin.map((x) => (
                <li key={`tiffin-${x.plan}`} className="flex items-baseline gap-3 py-2" data-testid="prep-tiffin" data-n={x.count} data-off={x.off}>
                  <span className="num-value min-w-8 text-h2 text-ink">{x.count}</span>
                  <span className="min-w-0 break-words text-body text-ink">
                    {t("tiffinPrep", { plan: x.plan })}
                    {x.off > 0 && <span className="block text-small text-ink-2">{t("tiffinOff", { n: x.off })}</span>}
                  </span>
                </li>
              ))}
            </ul>
            <CopyShare text={prepText} testId="prep-share" />
          </section>
        )}

        {data.orders.length === 0
          ? menu.length > 0 && <EmptyState className="empty-cat-food" icon={<ClipboardList />} title={to("emptyTitle")} tips={[to("emptyBody"), t("ordersEmptyTip2")]} />
          : (
          <div className="space-y-5" data-testid="order-list">
            {groups.map((g) => (
              <section key={g.key} aria-labelledby={`g-${g.key}`} data-testid="order-group">
                <h2 id={`g-${g.key}`} className="flex flex-wrap items-baseline justify-between gap-x-3 font-display text-h2 text-ink">
                  <span className="min-w-0 break-words">{g.time ?? (groups.length > 1 ? to("anyTime") : title)}</span>
                  <span className="num-value text-body text-ink-2">{g.orders.length}</span>
                </h2>
                {groups.length > 1 && <MakeLine items={g.make} />}
                <ul className="lines">
                  {g.orders.map((o) => (
                    <OrderRow key={o.id} order={o} showTime={false} />
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}

        {regular && <ToolOffer tool="tiffin_list" from="orders" title={tx("ask.tiffin_list.title", { name: String(regular.customer), n: Number(regular.days) })} body={tx("ask.tiffin_list.body")} first="/host/food/tiffin" target={page.id} />}
        <footer className="space-y-1 border-t border-line pt-3">
          {features.on.tiffin_list && (
            <p>
              <Link href="/host/food/tiffin" prefetch={false} className={quiet} data-testid="tiffin-link">
                {t("tiffinCard")}
                {features.tools.tiffin_list?.fresh && <NewTag>{tx("new")}</NewTag>}
              </Link>
            </p>
          )}
          <form method="post" action="/host/food/orders/export">
            <button type="submit" className={quiet} data-testid="food-export">
              <Download className="size-5 shrink-0" aria-hidden />
              {t("export")}
            </button>
          </form>
          <p className="text-small text-ink-3">{t("paidNote")}</p>
          <p className="text-small text-ink-3">{t("keptNote")}</p>
        </footer>
      </main>
    </>
  );
}

export default withWords("app/host/food/orders/page", OrdersPage);
