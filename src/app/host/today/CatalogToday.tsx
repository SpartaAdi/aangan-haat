import type { ReactNode } from "react";
import { ChevronRight, ClipboardList, IndianRupee, Share2 } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { PromptSpot } from "@/components/aangan/prompts/PromptSpot";
import { HelpButton } from "@/components/aangan/HelpButton";
import { ModePill } from "@/components/aangan/ModePill";
import { TopBar } from "@/components/aangan/TopBar";
import type { Locale } from "@/i18n/config";
import { dayDate, dayMonth } from "@/lib/attendance/format";
import { firstName, indiaToday } from "@/lib/attendance/rules";
import type { Account } from "@/lib/auth/account";
import { loadCatalogJobs, loadCatalogUnpaid } from "@/lib/catalog/load";
import type { MyPage } from "@/lib/host/load";
import { createSupabaseServer } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

/** V2b: the count in a tile note in Baloo (`.num-value`); the words stay Small. Server-rendered, no JS. */
const num = (chunks: ReactNode) => <span className="num-value text-h2 leading-none">{chunks}</span>;

const tile = "flex min-h-24 flex-col justify-between gap-2 rounded-card p-4 text-left";

/**
 * S11b · Today for a service / made-at-home page (DESIGN S-07k): Log jobs (orders) · Payments · Share my page, then
 * today's and upcoming jobs. Only this page's numbers, never merged with class or food tiles. No client JS.
 */
export async function CatalogToday({ page, account }: { page: MyPage; account: Account }) {
  const supabase = await createSupabaseServer();
  const today = indiaToday();
  const kind = page.type as "service" | "made";
  const [t, tt, locale, jobs, unpaid] = await Promise.all([
    getTranslations("catalog"),
    getTranslations("today"),
    getLocale() as Promise<Locale>,
    loadCatalogJobs(supabase, page.id),
    loadCatalogUnpaid(supabase, page.id),
  ]);
  const name = firstName(account.profile.full_name);
  const open = jobs.filter((j) => j.on >= today && j.status === "open");
  const todays = open.filter((j) => j.on === today);
  const next = open.filter((j) => j.on > today).slice(0, 5);
  return (
    <>
      <TopBar title={tt("title")} action={<ModePill account={account} />} />
      <main className="step-enter mx-auto max-w-lg space-y-6 px-4 pt-2 pb-12" data-testid="catalog-today" data-kind={kind}>
        <header>
          <h1 className="break-words font-display text-h1 text-ink">{name ? tt("greeting", { name }) : tt("greetingNoName")}</h1>
          <p className="mt-0.5 text-body text-ink-2" data-testid="today-date">
            {dayDate(today, locale)} · {page.name}
          </p>
        </header>

        {page.status !== "live" && (
          <Link href="/host" prefetch={false} className="pressable flex min-h-16 items-center gap-3 rounded-card bg-brand-tint p-4" data-testid="catalog-not-live">
            <span className="min-w-0 flex-1">
              <span className="block break-words text-body-strong text-ink">{t("notLive")}</span>
              <span className="block text-small font-semibold text-brand">{t("notLiveCta")}</span>
            </span>
            <ChevronRight className="size-5 shrink-0 text-ink-3" aria-hidden />
          </Link>
        )}

        <section className="grid grid-cols-2 gap-3" aria-label={tt("title")}>
          <Link href="/host/catalog/jobs" prefetch={false} className={cn(tile, "pressable col-span-2 min-h-28 rounded-sheet bg-lead text-white shadow-lead")} data-testid="tile-jobs">
            <ClipboardList className="size-8" aria-hidden />
            <span>
              <span className="block font-display text-h2 leading-tight">{t("tileLog", { kind })}</span>
              <span className="block text-small opacity-90">{t.rich("tileLogNote", { kind, n: todays.length, num })}</span>
            </span>
          </Link>
          <Link href="/host/catalog/payments" prefetch={false} className={cn(tile, "pressable border-[1.5px] border-line bg-surface text-ink")} data-testid="tile-payments">
            <IndianRupee className="size-7" aria-hidden />
            <span>
              <span className="block text-body-strong leading-tight text-ink">{t("tilePayments")}</span>
              <span className="block text-small text-ink-2">{t.rich("tilePaymentsNote", { n: unpaid.length, num })}</span>
            </span>
          </Link>
          <Link href="/host/catalog/share" prefetch={false} className={cn(tile, "pressable border-[1.5px] border-line bg-surface text-ink")} data-testid="tile-share">
            <Share2 className="size-7" aria-hidden />
            <span>
              <span className="block text-body-strong leading-tight text-ink">{t("tileShare")}</span>
              <span className="block text-small text-ink-2">{t("tileShareNote")}</span>
            </span>
          </Link>
        </section>

        <section className="space-y-2" aria-labelledby="jobs-today">
          <h2 id="jobs-today" className="font-display text-h2 text-ink">{t("todayJobs", { kind })}</h2>
          {todays.length === 0 && next.length === 0 ? (
            <p className="rounded-card bg-surface p-4 text-body text-ink-2 shadow-card">{t("todayNone", { kind })}</p>
          ) : (
            <ul className="divide-y divide-line rounded-card bg-surface px-4 shadow-card" data-testid="today-jobs">
              {[...todays, ...next].map((j) => (
                <li key={j.id} className="flex items-baseline justify-between gap-3 py-3" data-testid="today-job">
                  <span className="min-w-0 break-words text-body text-ink">
                    {j.name} · {j.tower}
                    <span className="block text-small text-ink-2">{j.lines.map((l) => `${l.qty} × ${l.name}`).join(", ")}</span>
                  </span>
                  <span className="shrink-0 text-small font-semibold text-ink-2">{j.on === today ? t("today") : dayMonth(j.on, locale)}</span>
                </li>
              ))}
            </ul>
          )}
          <Link href="/host/catalog/jobs" prefetch={false} className="pressable inline-flex min-h-11 items-center text-body font-semibold text-brand underline underline-offset-4">
            {t("openLog", { kind })}
          </Link>
        </section>
        <PromptSpot />
        <HelpButton className="w-full" />
      </main>
    </>
  );
}
