import { ChevronLeft, ChevronRight, Download } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import { StatTile } from "@/components/aangan/StatTile";
import { TopBar } from "@/components/aangan/TopBar";
import type { Locale } from "@/i18n/config";
import { firstName, indiaToday } from "@/lib/attendance/rules";
import { accountOrGuest } from "@/lib/auth/guard";
import { dueLine, fillTemplate, monthName, monthShort, monthStart, shiftMonth, type FeesMonth } from "@/lib/fees/format";
import { loadMyPage } from "@/lib/host/load";
import { formatINR } from "@/lib/rules/format";
import { createSupabaseServer } from "@/lib/supabase/server";
import { whatsappMessaging } from "@/lib/adapters/messaging";
import { BackToToday } from "../attendance/BackToToday";
import { FeesList } from "./FeesList";
import { UpiCard } from "./UpiCard";

export const metadata = { title: "Fees" };
export const dynamic = "force-dynamic";

/**
 * Fees (S7, host): one month's dues for the chosen class page — Collected and Pending computed from the dues,
 * the list (parents who say they've paid first), Mark paid / Waive / Send reminder, the UPI ID parents pay to,
 * and Excel. The app never touches money: parents pay the host's own UPI ID, or cash.
 */
export default async function FeesPage({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const account = await accountOrGuest();
  if (!account) redirect("/signin?as=host&next=/host/fees");
  const supabase = await createSupabaseServer();
  const page = await loadMyPage(supabase);
  if (!page || page.type !== "class") redirect("/host");
  const thisMonth = `${indiaToday().slice(0, 7)}-01`;
  const first = shiftMonth(thisMonth, -12);
  const asked = monthStart(m);
  const month = asked && asked <= thisMonth && asked >= first ? asked : thisMonth;
  const [res, t, tr, locale] = await Promise.all([
    supabase.rpc("fees_month", { p_business: page.id, p_month: month }),
    getTranslations("fees"),
    getTranslations("roster"),
    getLocale() as Promise<Locale>,
  ]);
  const data = (res.data ?? { month, upi: null, collected: 0, pending: 0, waived: 0, rows: [] }) as FeesMonth;
  const hostFirst = firstName(account.profile.full_name);
  const words = {
    off: tr("offWord"),
    reason: (r: string) => (r === "sibling" || r === "early_joiner" ? tr(`reasons.${r}`) : r),
    sessions: (n: number, fee: string) => t("sessions", { n, fee }),
  };
  const rows = data.rows.map((r) => {
    const amount = formatINR(r.amount, locale);
    const line = dueLine(r, locale, words);
    const v = {
      parent: r.parent ?? "",
      child: r.child ?? "",
      batch: r.batch,
      month: monthShort(month, locale),
      amount,
      upi: data.upi ?? "",
      host: hostFirst || page.name,
    };
    const tpl = t.raw(r.parent ? (r.child ? "wa.withChild" : "wa.noChild") : r.child ? "wa.noParent" : "wa.nobody") as string;
    const text = [fillTemplate(tpl, v), data.upi ? fillTemplate(t.raw("wa.upi") as string, v) : null, fillTemplate(t.raw("wa.sign") as string, v)]
      .filter(Boolean)
      .join("\n");
    return {
      id: r.id,
      title: r.child ?? r.parent ?? t("noName", { tail: (r.phone ?? "").slice(-4) }),
      sub: [r.child && r.parent ? t("parentOf", { name: r.parent }) : null, r.batch].filter(Boolean).join(" · "),
      // Only when it adds something (a discount or per-class sum): not the same amount twice (S7b audit).
      // A waived row shows ₹0, so there the line is the only place the usual fee still appears: keep it.
      line: r.status !== "waived" && line === amount ? "" : line,
      // "No fee this month" shows ₹0, not the month's fee next to a "No fee" chip; the line keeps the usual fee.
      amount: r.status === "waived" ? formatINR(0, locale) : amount,
      status: r.status,
      method: r.method,
      said: r.parent_said_at !== null,
      left: r.left,
      remind: r.phone ? whatsappMessaging.whatsappLink(text, r.phone) : null,
    };
  });
  const isThisMonth = month === thisMonth;

  return (
    <>
      <TopBar title={t("title")} start={<BackToToday />} />
      <main className="step-enter mx-auto max-w-lg space-y-5 px-4 pt-2 pb-12">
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
        {page.name && <p className="-mt-3 text-center text-small text-ink-3">{page.name}</p>}

        {/* Two tiles side by side only when a lakh-sized total still fits on one line. */}
        <section className="grid grid-cols-1 gap-3 min-[400px]:grid-cols-2" aria-label={t("summary")}>
          <StatTile value={formatINR(data.collected, locale)} label={t("collected")} tone="success" className="[&>p:first-child]:text-h2" />
          <StatTile value={formatINR(data.pending, locale)} label={t("pending")} tone={data.pending > 0 ? "warn" : "default"} className="[&>p:first-child]:text-h2" />
        </section>

        <UpiCard upi={data.upi} />

        <FeesList rows={rows} />

        {rows.length > 0 && (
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
