import type { ReactNode } from "react";
import { ChevronRight, ClipboardList, IndianRupee, MessageCircle } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { PromptSpot } from "@/components/aangan/prompts/PromptSpot";
import { HelpButton } from "@/components/aangan/HelpButton";
import { ModePill } from "@/components/aangan/ModePill";
import { TopBar } from "@/components/aangan/TopBar";
import type { Locale } from "@/i18n/config";
import { dayDate } from "@/lib/attendance/format";
import { firstName, indiaToday } from "@/lib/attendance/rules";
import type { Account } from "@/lib/auth/account";
import { loadFoodDay, loadFoodUnpaid, loadTiffinDues } from "@/lib/food/load";
import type { MyPage } from "@/lib/host/load";
import { createSupabaseServer } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

/** V2b: the count in a tile note in Baloo (`.num-value`); the words stay Small. Server-rendered, no JS. */
const num = (chunks: ReactNode) => <span className="num-value text-h2 leading-none">{chunks}</span>;

const tile = "flex min-h-24 flex-col justify-between gap-2 rounded-card p-4 text-left";

/**
 * S11a · Food Today (DESIGN S-07): the chosen food page's three tiles, Log orders · Payments · Message, then today's
 * prep list. Only this page's numbers (never merged with a class page's Today). Server-rendered: no client JS.
 */
export async function FoodToday({ page, account }: { page: MyPage; account: Account }) {
  const supabase = await createSupabaseServer();
  const today = indiaToday();
  const [t, tt, locale, day, unpaid, dues] = await Promise.all([
    getTranslations("food"),
    getTranslations("today"),
    getLocale() as Promise<Locale>,
    loadFoodDay(supabase, page.id, today),
    loadFoodUnpaid(supabase, page.id),
    // S11a Part F: unpaid tiffin dues count on the Payments tile too.
    loadTiffinDues(supabase, page.id),
  ]);
  const name = firstName(account.profile.full_name);
  return (
    <>
      <TopBar title={tt("title")} action={<ModePill account={account} />} />
      <main className="step-enter mx-auto max-w-lg space-y-6 px-4 pt-2 pb-12" data-testid="food-today">
        <header>
          <h1 className="break-words font-display text-h1 text-ink">{name ? tt("greeting", { name }) : tt("greetingNoName")}</h1>
          <p className="mt-0.5 text-body text-ink-2" data-testid="today-date">
            {dayDate(today, locale)} · {page.name}
          </p>
        </header>

        {page.status !== "live" && (
          <Link href="/host" prefetch={false} className="pressable flex min-h-16 items-center gap-3 rounded-card bg-brand-tint p-4" data-testid="food-not-live">
            <span className="min-w-0 flex-1">
              <span className="block break-words text-body-strong text-ink">{t("notLive")}</span>
              <span className="block text-small font-semibold text-brand">{t("notLiveCta")}</span>
            </span>
            <ChevronRight className="size-5 shrink-0 text-ink-3" aria-hidden />
          </Link>
        )}

        <section className="grid grid-cols-2 gap-3" aria-label={tt("title")}>
          <Link href="/host/food/orders" prefetch={false} className={cn(tile, "pressable col-span-2 min-h-28 rounded-sheet bg-lead text-white shadow-lead")} data-testid="tile-orders">
            <ClipboardList className="size-8" aria-hidden />
            <span>
              <span className="block font-display text-h2 leading-tight">{t("tileOrders")}</span>
              <span className="block text-small opacity-90">{t.rich("tileOrdersNote", { n: day.orders.length, num })}</span>
            </span>
          </Link>
          <Link href="/host/food/payments" prefetch={false} className={cn(tile, "pressable border-[1.5px] border-line bg-surface text-ink")} data-testid="tile-payments">
            <IndianRupee className="size-7" aria-hidden />
            <span>
              <span className="block text-body-strong leading-tight text-ink">{t("tilePayments")}</span>
              <span className="block text-small text-ink-2">{t.rich("tilePaymentsNote", { n: unpaid.length + dues.length, num })}</span>
            </span>
          </Link>
          <Link href="/host/food/message" prefetch={false} className={cn(tile, "pressable border-[1.5px] border-line bg-surface text-ink")} data-testid="tile-food-message">
            <MessageCircle className="size-7" aria-hidden />
            <span>
              <span className="block text-body-strong leading-tight text-ink">{t("tileMessage")}</span>
              <span className="block text-small text-ink-2">{t("tileMessageNote")}</span>
            </span>
          </Link>
        </section>

        <section className="space-y-2" aria-labelledby="prep-today">
          <h2 id="prep-today" className="font-display text-h2 text-ink">{t("todayPrep")}</h2>
          {day.prep.length === 0 && day.tiffin.length === 0 ? (
            <p className="rounded-card bg-surface p-4 text-body text-ink-2 shadow-card">{t("todayNone")}</p>
          ) : (
            <ul className="divide-y divide-line rounded-card bg-surface px-4 shadow-card" data-testid="today-prep">
              {day.prep.map((p) => (
                <li key={p.name} className="flex items-baseline justify-between gap-3 py-3">
                  <span className="min-w-0 break-words text-body text-ink">{p.name}</span>
                  <span className="shrink-0 font-display text-h2 text-ink tabular-nums">{p.qty}</span>
                </li>
              ))}
              {/* S11a Part F: tiffins to make today, per plan; skips and pauses already taken off. */}
              {day.tiffin.map((p) => (
                <li key={`tiffin-${p.plan}`} className="flex items-baseline justify-between gap-3 py-3" data-testid="prep-tiffin" data-n={p.count} data-off={p.off}>
                  <span className="min-w-0 break-words text-body text-ink">
                    {t("tiffinPrep", { plan: p.plan })}
                    {p.off > 0 && <span className="block text-small text-ink-2">{t("tiffinOff", { n: p.off })}</span>}
                  </span>
                  <span className="shrink-0 font-display text-h2 text-ink tabular-nums">{p.count}</span>
                </li>
              ))}
            </ul>
          )}
          <Link href="/host/food/orders" prefetch={false} className="pressable inline-flex min-h-11 items-center text-body font-semibold text-brand underline underline-offset-4">
            {t("openDay")}
          </Link>
        </section>
        <PromptSpot />
        <HelpButton className="w-full" />
      </main>
    </>
  );
}
