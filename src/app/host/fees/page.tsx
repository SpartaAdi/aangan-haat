import { withWords } from "@/i18n/words";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import { PauseOffer, type PauseOfferData } from "@/components/aangan/OfferCard";
import { TopBar } from "@/components/aangan/TopBar";
import type { Locale } from "@/i18n/config";
import { indiaToday } from "@/lib/attendance/rules";
import { accountOrGuest } from "@/lib/auth/guard";
import { loadCatalogUnpaid, type CatalogJob } from "@/lib/catalog/load";
import { monthName, monthStart, shiftMonth, type FeeRow, type FeesMonth } from "@/lib/fees/format";
import { feeItems, hostFirstName, saleItems } from "@/lib/fees/items";
import { loadFoodUnpaid, loadTiffinDues, type FoodOrder, type TiffinDue } from "@/lib/food/load";
import { loadMyPages, type MyPage } from "@/lib/host/load";
import { loadMyUpis, sameUpiFor } from "@/lib/host/upi";
import { createSupabaseServer } from "@/lib/supabase/server";
import { BackToToday } from "../attendance/BackToToday";
import { FeesBoard, type BoardPage } from "./FeesBoard";

export const metadata = { title: "Fees" };
export const dynamic = "force-dynamic";

const arrow = "pressable grid size-11 place-items-center rounded-chip bg-surface text-ink shadow-card aria-disabled:pointer-events-none aria-disabled:opacity-40";
type Paid = { orders: unknown[]; dues: TiffinDue[] };

/**
 * R2b · Fees and payments (PLAN.md §5, §7): one screen for every page that is paid for. A class page shows a month, the
 * others the last 30 days. The app never touches money: people pay the host's own UPI ID of that page, or cash, and
 * "paid" is her own note. ?m= the month, ?p= one page (old Payments links land here with it).
 */
async function FeesPage({ searchParams }: { searchParams: Promise<{ m?: string; p?: string }> }) {
  const { m, p } = await searchParams;
  const account = await accountOrGuest();
  if (!account) redirect("/signin?as=host&next=/host/fees");
  const supabase = await createSupabaseServer();
  const mine = (await loadMyPages(supabase)).filter((x) => x.type !== "event");
  if (!mine.length) redirect("/host");
  const today = indiaToday();
  const now = `${today.slice(0, 7)}-01`;
  const first = shiftMonth(now, -12);
  const asked = monthStart(m);
  const month = asked && asked <= now && asked >= first ? asked : now;
  const thisMonth = month === now;
  const host = hostFirstName(account.profile.full_name);
  const [t, tf, locale, upis, away, loaded] = await Promise.all([
    getTranslations("pay"),
    getTranslations("fees"),
    getLocale() as Promise<Locale>,
    loadMyUpis(supabase),
    // S13c: one card when a parent's leave covers 7+ days of this month (reads only).
    thisMonth && mine.some((x) => x.type === "class") ? supabase.rpc("host_pause_offer") : null,
    Promise.all(mine.map((x) => (x.type === "class" ? classPage(x) : salesPage(x)))),
  ]);
  const offer = (away?.data ?? null) as PauseOfferData | null;
  // A closed page stays only while something of it is still written here.
  const pages = loaded.filter((x) => !x.closed || x.items.length > 0 || x.earlier.length > 0).map((x) => ({ ...x, same: sameUpiFor(upis, x.id) }))
    // The chips stand in the order of the list below them: classes, then what is sold.
    .sort((a, b) => Number(a.kind !== "class") - Number(b.kind !== "class"));
  const kinds = { fees: mine.some((x) => x.type === "class" && !x.closed_at) || pages.some((x) => x.kind === "class"), sales: pages.some((x) => x.kind !== "class") };
  const start = pages.length > 1 ? (pages.find((x) => x.id === p)?.id ?? null) : null;
  const to = (month: string) => `/host/fees?m=${month.slice(0, 7)}`;

  return (
    <>
      <TopBar main title={kinds.fees ? (kinds.sales ? t("titleBoth") : tf("title")) : (await getTranslations("food"))("payTitle")} start={<BackToToday />} />
      <main className="step-enter mx-auto max-w-lg space-y-6 px-4 pt-2 pb-12">
        <FeesBoard
          key={month}
          pages={pages}
          start={start}
          month={month.slice(0, 7)}
          monthName={monthName(month, locale)}
          thisMonth={thisMonth}
          months={
            <div className="flex items-center justify-between gap-2" data-testid="fees-month">
              <Link href={month > first ? to(shiftMonth(month, -1)) : "#"} prefetch={false} aria-disabled={month <= first} aria-label={tf("prevMonth")} className={arrow} data-testid="fees-prev">
                <ChevronLeft className="size-5" aria-hidden />
              </Link>
              <h2 className="min-w-0 text-center font-display text-h2 text-ink" data-testid="fees-month-name">{monthName(month, locale)}</h2>
              <Link href={thisMonth ? "#" : to(shiftMonth(month, 1))} prefetch={false} aria-disabled={thisMonth} aria-label={tf("nextMonth")} className={arrow} data-testid="fees-next">
                <ChevronRight className="size-5" aria-hidden />
              </Link>
            </div>
          }
          offer={offer && <PauseOffer offer={offer} month={month.slice(0, 7)} />}
          heads={
            // Only where the lines stand in columns (src/app/wide.css). Read aloud, each line says everything itself.
            <li aria-hidden className="fee-heads" data-testid="fee-heads">
              {(["name", "amount", "about"] as const).map((k) => <span key={k}>{tf(`heads.${k}`)}</span>)}
            </li>
          }
        />
      </main>
    </>
  );

  // fees_month and the others check that each page is hers; one call per page, all side by side.
  async function classPage(x: MyPage): Promise<Omit<BoardPage, "same">> {
    const [now, before] = await Promise.all([supabase.rpc("fees_month", { p_business: x.id, p_month: month }), thisMonth ? supabase.rpc("fees_earlier", { p_business: x.id }) : null]);
    const data = (now.data ?? { upi: null, collected: 0, pending: 0, rows: [] }) as Pick<FeesMonth, "upi" | "collected" | "pending" | "rows">;
    const page = { id: x.id, name: x.name, upi: data.upi };
    const [items, earlier] = await Promise.all([feeItems(data.rows, page, month, host), feeItems((before?.data ?? []) as (FeeRow & { period: string })[], page, month, host, true)]);
    return { ...page, kind: "class", closed: !!x.closed_at, items, earlier, received: data.collected, toCome: data.pending };
  }
  async function salesPage(x: MyPage): Promise<Omit<BoardPage, "same">> {
    const food = x.type === "food";
    const [upi, unpaid, dues, done] = await Promise.all([
      supabase.rpc("food_upi", { p_business: x.id }).then((r) => (typeof r.data === "string" ? r.data : null)),
      food ? loadFoodUnpaid(supabase, x.id) : loadCatalogUnpaid(supabase, x.id),
      food ? loadTiffinDues(supabase, x.id) : [],
      supabase.rpc("payments_paid", { p_business: x.id }).then((r) => (r.data ?? { orders: [], dues: [] }) as Paid),
    ]);
    const page = { id: x.id, name: x.name, upi };
    const items = await saleItems(page, food ? { food: [...unpaid, ...done.orders] as FoodOrder[] } : { jobs: [...unpaid, ...done.orders] as CatalogJob[] }, [...dues, ...done.dues]);
    const sum = (paid: boolean) => items.filter((i) => (i.state === "paid") === paid).reduce((n, i) => n + i.amount, 0) / 100;
    return { ...page, kind: x.type as "food" | "service" | "made", closed: !!x.closed_at, items, earlier: [], received: sum(true), toCome: sum(false) };
  }
}

export default withWords("app/host/fees/page", FeesPage);
