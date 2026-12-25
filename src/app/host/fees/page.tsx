import { ChevronLeft, ChevronRight, Download } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import { StatTile } from "@/components/aangan/StatTile";
import { TopBar } from "@/components/aangan/TopBar";
import { SideSwitch } from "@/components/aangan/WorkSwitch";
import type { Locale } from "@/i18n/config";
import { dateRange } from "@/lib/attendance/format";
import { firstName, indiaToday } from "@/lib/attendance/rules";
import { accountOrGuest } from "@/lib/auth/guard";
import { dueLine, fillTemplate, monthName, monthShort, monthStart, owed, shiftMonth, type FeesMonth } from "@/lib/fees/format";
import { loadFeatures } from "@/lib/host/features";
import { loadMyPages } from "@/lib/host/load";
import { loadMyUpis, sameUpiFor } from "@/lib/host/upi";
import { formatINR } from "@/lib/rules/format";
import { createSupabaseServer } from "@/lib/supabase/server";
import { whatsappMessaging } from "@/lib/adapters/messaging";
import { PauseOffer, type PauseOfferData } from "@/components/aangan/OfferCard";
import { BackToToday } from "../attendance/BackToToday";
import { FeesList } from "./FeesList";
import { UpiCard } from "./UpiCard";

export const metadata = { title: "Fees" };
export const dynamic = "force-dynamic";

/**
 * Fees (S7, host): one month's dues — Collected and Pending computed from the dues,
 * the list (parents who say they've paid first), Mark paid / Waive / Send reminder, the UPI ID parents pay to,
 * and Excel. The app never touches money: parents pay the host's own UPI ID, or cash.
 * S7c: every class page of this login, like Today (Aditya, 11 Dec). Totals are summed over them; with two or more,
 * each page gets a heading, its own UPI card and its own list. With one page the screen is as before.
 */
export default async function FeesPage({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const account = await accountOrGuest();
  if (!account) redirect("/signin?as=host&next=/host/fees");
  const supabase = await createSupabaseServer();
  const pages = (await loadMyPages(supabase)).filter((p) => p.type === "class");
  if (!pages.length) redirect("/host");
  const several = pages.length > 1;
  const thisMonth = `${indiaToday().slice(0, 7)}-01`;
  const first = shiftMonth(thisMonth, -12);
  const asked = monthStart(m);
  const month = asked && asked <= thisMonth && asked >= first ? asked : thisMonth;
  // fees_month checks each page is hers (and brings its dues up to date); one call per page, in parallel.
  const [months, t, tr, locale, upis, td, tp, features, away] = await Promise.all([
    Promise.all(pages.map((p) => supabase.rpc("fees_month", { p_business: p.id, p_month: month }))),
    getTranslations("fees"),
    getTranslations("roster"),
    getLocale() as Promise<Locale>,
    loadMyUpis(supabase),
    getTranslations("myData"),
    getTranslations("feePause"),
    loadFeatures(),
    // S13c: one card when a parent's leave covers 7+ days of this month (reads only).
    month === thisMonth ? supabase.rpc("host_pause_offer") : null,
  ]);
  const offer = (away?.data ?? null) as PauseOfferData | null;
  const hostFirst = firstName(account.profile.full_name);
  const words = {
    off: tr("offWord"),
    reason: (r: string) => (r === "sibling" || r === "early_joiner" ? tr(`reasons.${r}`) : r),
    sessions: (n: number, fee: string) => t("sessions", { n, fee }),
    paused: (from: string, to: string) => tp("paused", { dates: dateRange(from, to, locale) }),
  };
  const groups = pages.map((page, i) => {
    const data = (months[i]?.data ?? { month, upi: null, collected: 0, pending: 0, waived: 0, rows: [] }) as FeesMonth;
    const rows = data.rows.map((r) => {
      const amount = formatINR(r.amount, locale);
      const line = dueLine(r, locale, words);
      const v = {
        parent: r.parent ?? "",
        child: r.child ?? "",
        batch: r.batch,
        month: monthShort(month, locale),
        amount: r.pause ? `${amount} (${words.paused(r.pause.from, r.pause.to)})` : amount,
        // The reminder asks for this row's own page's UPI ID.
        upi: data.upi ?? "",
        host: hostFirst || page.name,
      };
      const tpl = t.raw(r.parent ? (r.child ? "wa.withChild" : "wa.noChild") : r.child ? "wa.noParent" : "wa.nobody") as string;
      const text = [fillTemplate(tpl, v), data.upi ? fillTemplate(t.raw("wa.upi") as string, v) : null, fillTemplate(t.raw("wa.sign") as string, v)]
        .filter(Boolean)
        .join("\n");
      return {
        id: r.id,
        // S12a (Q3): a parent took back the child's details → the fee row stays, with no name or phone.
        title: r.child ?? r.parent ?? (r.phone ? t("noName", { tail: r.phone.slice(-4) }) : td("removedStudent")),
        sub: [r.child && r.parent ? t("parentOf", { name: r.parent }) : null, r.batch].filter(Boolean).join(" · "),
        // Only when it adds something (a discount or per-class sum): not the same amount twice (S7b audit).
        // A waived row shows ₹0, so there the line is the only place the usual fee still appears: keep it.
        line: r.status !== "waived" && line === amount ? "" : line,
        // "No fee this month" shows ₹0, not the month's fee next to a "No fee" chip; the line keeps the usual fee.
        amount: formatINR(owed(r), locale),
        status: r.status,
        method: r.method,
        said: r.parent_said_at !== null,
        left: r.left,
        // S13c: monthly fees only, while unpaid (the parent hasn't tapped "I've paid"); an existing pause stays editable.
        pause:
          r.cycle === "monthly" && r.status === "due" && r.parent_said_at === null && r.phone && r.base > 0 && (features.tools.scheduling || r.pause)
            ? { href: `/host/fees/pause?e=${r.enrollment}&m=${month.slice(0, 7)}`, label: tp(r.pause ? "change" : "link") }
            : null,
        remind: r.phone ? whatsappMessaging.whatsappLink(text, r.phone) : null,
      };
    });
    return { page, data, rows };
  });
  const collected = groups.reduce((n, g) => n + g.data.collected, 0);
  const pending = groups.reduce((n, g) => n + g.data.pending, 0);
  const anyRows = groups.some((g) => g.rows.length > 0);
  const isThisMonth = month === thisMonth;

  return (
    <>
      <TopBar title={t("title")} start={<BackToToday />} />
      <main className="step-enter mx-auto max-w-lg space-y-5 px-4 pt-2 pb-12">
        <SideSwitch door="pay" at={null} />
        <header className="flex items-center justify-between gap-2" data-testid="fees-month">
          <Link
            href={month > first ? `/host/fees?m=${shiftMonth(month, -1).slice(0, 7)}` : "#"}
            prefetch={false}
            aria-disabled={month <= first}
            aria-label={t("prevMonth")}
            className="pressable grid size-11 place-items-center rounded-chip bg-surface text-ink shadow-card aria-disabled:pointer-events-none aria-disabled:opacity-40"
            data-testid="fees-prev"
          >
            <ChevronLeft className="size-5" aria-hidden />
          </Link>
          <h1 className="min-w-0 text-center font-display text-h2 text-ink" data-testid="fees-month-name">
            {monthName(month, locale)}
          </h1>
          <Link
            href={isThisMonth ? "#" : `/host/fees?m=${shiftMonth(month, 1).slice(0, 7)}`}
            prefetch={false}
            aria-disabled={isThisMonth}
            aria-label={t("nextMonth")}
            className="pressable grid size-11 place-items-center rounded-chip bg-surface text-ink shadow-card aria-disabled:pointer-events-none aria-disabled:opacity-40"
            data-testid="fees-next"
          >
            <ChevronRight className="size-5" aria-hidden />
          </Link>
        </header>
        {!several && groups[0]?.page.name && <p className="-mt-3 text-center text-small text-ink-3">{groups[0].page.name}</p>}

        {/* Side by side wherever a lakh-sized total still fits on one line, also with Bigger text. */}
        <section className="grid grid-cols-[repeat(auto-fit,minmax(9.5rem,1fr))] gap-3" aria-label={t("summary")}>
          <StatTile value={formatINR(collected, locale)} label={t("collected")} tone="success" className="[&>p:first-child]:text-h2" />
          <StatTile value={formatINR(pending, locale)} label={t("pending")} tone={pending > 0 ? "warn" : "default"} className="[&>p:first-child]:text-h2" />
        </section>

        {offer && <PauseOffer offer={offer} month={month.slice(0, 7)} />}

        {several ? (
          groups.map((g, i) => (
            <section key={g.page.id} aria-labelledby={`fees-page-${i}`} className="space-y-3 pt-2" data-testid="fees-page">
              <h2 id={`fees-page-${i}`} className="break-words font-display text-h2 text-ink" data-testid="fees-page-name">
                {g.page.name}
              </h2>
              <UpiCard pageId={g.page.id} upi={g.data.upi} label={g.page.name} same={sameUpiFor(upis, g.page.id)} />
              <FeesList rows={g.rows} scope={`p${i}-`} />
            </section>
          ))
        ) : groups[0] ? (
          <>
            <UpiCard pageId={groups[0].page.id} upi={groups[0].data.upi} same={sameUpiFor(upis, groups[0].page.id)} />
            <FeesList rows={groups[0].rows} />
          </>
        ) : null}

        {anyRows && (
          <form method="post" action="/host/fees/export" className="space-y-1">
            <input type="hidden" name="m" value={month.slice(0, 7)} />
            <button type="submit" className="pressable inline-flex min-h-11 items-center gap-2 text-body font-semibold text-brand underline underline-offset-4" data-testid="fees-export">
              <Download className="size-4" aria-hidden />
              {t("export")}
            </button>
            <p className="text-small text-ink-3">{t("exportNote")}</p>
          </form>
        )}
      </main>
    </>
  );
}
