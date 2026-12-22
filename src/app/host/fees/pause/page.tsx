import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { BackLink } from "@/components/aangan/BackLink";
import { SubmitButton } from "@/components/aangan/SubmitButton";
import { TopBar } from "@/components/aangan/TopBar";
import type { Locale } from "@/i18n/config";
import { dateRange } from "@/lib/attendance/format";
import { accountOrGuest } from "@/lib/auth/guard";
import { monthName, monthStart } from "@/lib/fees/format";
import { formatINR } from "@/lib/rules/format";
import { createSupabaseServer } from "@/lib/supabase/server";
import { isUuid } from "@/lib/waitlist/rules";
import { savePause } from "./actions";

export const metadata = { title: "Pause the fee" };
export const dynamic = "force-dynamic";

type Q = { e?: string; m?: string; from?: string; to?: string; err?: string };
type Sheet = {
  child: string | null;
  parent: string | null;
  batch: string;
  month: string;
  month_end: string;
  from: string | null;
  to: string | null;
  from_leave: boolean;
  saved: { from: string; to: string } | null;
  on: boolean;
  problem: Blocked | null;
  fee: number | null;
  total: number | null;
  paused: number | null;
  amount: number | null;
};
const BLOCKED = ["cycle", "no_fee", "paid", "waived", "said", "no_days"] as const;
type Blocked = (typeof BLOCKED)[number];
const PROBLEMS = [...BLOCKED, "none", "all", "dates", "off", "failed"] as const;
type Problem = (typeof PROBLEMS)[number];

const ARROW = "→";
const DAY = /^\d{4}-\d{2}-\d{2}$/;
/** A real calendar date ("2026-02-31" isn't one: the database would refuse the whole read). */
const day = (v: string | undefined) => (v && DAY.test(v) && !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().startsWith(v) ? v : null);
const input = "min-h-[52px] w-full min-w-0 rounded-chip border-[1.5px] border-ink-3/40 bg-surface px-3 text-body text-ink outline-none focus:border-brand";
const primary = "pressable inline-flex min-h-[52px] w-full items-center justify-center rounded-card bg-brand px-5 py-3 text-center text-body font-semibold text-white shadow-card disabled:opacity-60";
const outline = "pressable inline-flex min-h-12 w-full items-center justify-center rounded-card border-[1.5px] border-brand bg-surface px-4 text-center text-body font-semibold text-brand disabled:opacity-60";

/**
 * S13c run 2 · Pause a monthly fee for some days of one month. Pick the dates (filled in from the parent's leave note),
 * see the sum, then save. Fee after discount × class days left ÷ class days that month. Only money changes.
 */
export default async function PauseFeePage({ searchParams }: { searchParams: Promise<Q> }) {
  const q = await searchParams;
  const month = monthStart(q.m);
  if (!isUuid(q.e) || !month) redirect("/host/fees");
  const m = month.slice(0, 7);
  const account = await accountOrGuest();
  if (!account) redirect(`/signin?as=host&next=${encodeURIComponent(`/host/fees/pause?e=${q.e}&m=${m}`)}`);
  const supabase = await createSupabaseServer();
  const [{ data, error }, t, tm, locale] = await Promise.all([
    supabase.rpc("fee_pause_sheet", { p_enrollment: q.e, p_month: month, p_from: day(q.from), p_to: day(q.to) }),
    getTranslations("feePause"),
    getTranslations("hostMore"),
    getLocale() as Promise<Locale>,
  ]);
  const s = data as Sheet | null;
  if (error || !s) notFound();
  const monthText = monthName(month, locale);
  const asked = q.from !== undefined || q.to !== undefined;
  // One line at most: why it can't be paused at all, else what's wrong with these dates.
  const dates: Problem | null = s.total === null ? (asked ? "dates" : null) : s.paused === 0 ? "none" : s.paused === s.total ? "all" : null;
  const tapped = (PROBLEMS as readonly string[]).includes(q.err ?? "") ? (q.err as Problem) : null;
  const problem: Problem | null = s.problem ?? (!s.on && !s.saved ? "off" : (dates ?? (tapped === "failed" ? "failed" : null)));
  const open = s.problem === null && (s.on || s.saved !== null);
  const sum = open && dates === null && s.total !== null && s.paused !== null && s.fee !== null && s.amount !== null && s.from && s.to ? { left: s.total - s.paused, total: s.total, fee: s.fee, amount: s.amount, from: s.from, to: s.to } : null;
  const hidden = (
    <>
      <input type="hidden" name="e" value={q.e} />
      <input type="hidden" name="m" value={m} />
    </>
  );
  return (
    <>
      <TopBar title={t("title")} start={<BackLink href={`/host/fees?m=${m}`} label={t("backToFees")} />} />
      <main className="step-enter mx-auto max-w-lg space-y-5 px-4 pt-2 pb-12">
        <header>
          <h1 className="break-words font-display text-h1 text-ink">{s.child ?? s.parent ?? s.batch}</h1>
          <p className="break-words text-body text-ink-2">
            {s.batch} · {monthText}
          </p>
          <p className="mt-2 text-body text-ink-2">{t("intro")}</p>
        </header>
        {open && (
          <form method="get" className="space-y-3" data-testid="pause-dates">
            {hidden}
            <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2">
              {(["from", "to"] as const).map((k) => (
                <label key={k} className="block min-w-0">
                  <span className="mb-1 block text-body text-ink">{t(k)}</span>
                  <input type="date" name={k} required min={s.month} max={s.month_end} defaultValue={s[k] ?? ""} className={input} data-testid={`pause-${k}`} />
                </label>
              ))}
            </div>
            {s.from_leave && <p className="text-small text-ink-3" data-testid="pause-from-leave">{t("fromLeave")}</p>}
            <button type="submit" className={outline} data-testid="pause-show">
              {t("show")}
            </button>
          </form>
        )}
        {problem && (
          <p role="alert" className="break-words rounded-card bg-warn/10 p-4 text-body text-ink" data-testid="pause-problem" data-problem={problem}>
            {t(`problem.${problem}`, { month: monthText })}
          </p>
        )}
        {!open && (
          <Link href={problem === "off" ? "/host/more/tools" : `/host/fees?m=${m}`} prefetch={false} className={outline} data-testid="pause-back">
            {problem === "off" ? tm("toolsTitle") : t("backToFees")}
          </Link>
        )}
        {sum && (
          <section className="space-y-3 rounded-card bg-surface p-4 shadow-card" data-testid="pause-sum">
            <p className="text-body text-ink-2">{t("sum", { left: sum.left, total: sum.total })}</p>
            <p className="flex flex-wrap items-baseline gap-x-2">
              <span className="num-value text-body text-ink-2">{formatINR(sum.fee, locale)}</span>
              <span aria-hidden className="text-ink-3">{ARROW}</span>
              <span className="num-value text-h1 text-ink" data-testid="pause-amount">{formatINR(sum.amount, locale)}</span>
            </p>
            <form action={savePause}>
              {hidden}
              <input type="hidden" name="from" value={sum.from} />
              <input type="hidden" name="to" value={sum.to} />
              <SubmitButton label={t("save", { dates: dateRange(sum.from, sum.to, locale) })} busy={t("saving")} className={primary} testId="pause-save" />
            </form>
          </section>
        )}
        {open && s.saved && (
          <form action={savePause}>
            {hidden}
            <input type="hidden" name="act" value="remove" />
            <SubmitButton label={t("remove")} busy={t("saving")} className="pressable inline-flex min-h-11 items-center text-body font-semibold text-danger underline underline-offset-4" testId="pause-remove" />
          </form>
        )}
      </main>
    </>
  );
}
