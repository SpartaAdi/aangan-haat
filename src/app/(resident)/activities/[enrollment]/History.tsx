import { getTranslations } from "next-intl/server";
import { WhyPick } from "@/components/aangan/day/WhyPick";
import { SeeMore } from "@/components/aangan/SeeMore";
import type { Locale } from "@/i18n/config";
import { dayDate } from "@/lib/attendance/format";
import { monthSummary, parentCanReason, type ParentRow } from "@/lib/attendance/notices";
import { addDays } from "@/lib/attendance/rules";
import { monthName } from "@/lib/fees/format";
import { cn } from "@/lib/utils";
import { whyWords } from "./Notes";

/** Days on the screen before "n more days". */
const FIRST = 6;

/**
 * This month and the last 90 days (S6b, S10d). The rows come from the host's own marks (my_attendance): what the parent
 * sees is what the host marked. R3b: this month (and any month with a day in the last two weeks) stands open, the newest
 * days first; everything older is behind one line.
 */
export async function History({ rows, today, host, locale }: { rows: ParentRow[]; today: string; host: string | null; locale: Locale }) {
  const [t, td, ta, why] = await Promise.all([getTranslations("parentClass"), getTranslations("day"), getTranslations("attendance"), whyWords()]);
  const m = monthSummary(rows, today);
  const main = m.marked ? t("month", { present: m.present, marked: m.marked }) : t("monthNone");
  const rest = [m.makeups ? t("monthMakeups", { n: m.makeups }) : null, m.unmarked ? t("monthUnmarked", { n: m.unmarked }) : null].filter(Boolean).join(" · ");
  const months = byMonth(rows);
  const recent = months.filter(([, list]) => list.some((r) => r.date >= addDays(today, -14)));
  const older = months.filter((x) => !recent.includes(x));

  const row = (r: ParentRow) => {
    const canReason = parentCanReason(r, today);
    const day = r.label ?? dayDate(r.date, locale);
    return (
      <li key={r.slot ?? r.date} className="px-4 py-2.5" data-testid="history-row" data-date={r.date} data-status={r.status ?? (r.leave ? "leave" : "none")}>
        <div className="flex items-center gap-2">
          <span className="min-w-0 flex-1 text-body text-ink">{day}</span>
          {r.makeup && <span className="rounded-chip bg-brand-tint px-2 py-0.5 text-small font-semibold text-brand" data-testid="history-makeup">{t("makeup")}</span>}
          <span
            className={cn(
              "shrink-0 rounded-chip px-2 py-0.5 text-small font-semibold",
              r.status === "present" ? "bg-success-tint text-success-ink" : r.status === "absent" ? "bg-danger-tint text-danger" : "bg-chip-neutral text-ink-2",
            )}
            data-testid="history-word"
          >
            {r.status === "present" ? t("present") : r.status === "absent" ? t("absent") : r.leave ? t("onLeave") : t("notMarked")}
            {r.status === "absent" && r.reason && !canReason ? ` · ${ta(`reasons.${r.reason}`)}` : ""}
          </span>
        </div>
        {r.status === "absent" && r.reason && r.reason_by === "host" && (
          <p className="mt-1 text-small text-ink-2" data-testid="reason-by-host">{host ? t("reasonByHost", { host }) : t("reasonByHostNoName")}</p>
        )}
        {canReason && r.id && (
          <div className="mt-2">
            <WhyPick key={r.reason ?? ""} on={{ attendance: r.id }} value={r.reason} words={why} label={`${day}: ${t("reasonLabel")}`} testId="row-reason" />
          </div>
        )}
      </li>
    );
  };
  const list = (of: ParentRow[]) => (
    <ul className="divide-y divide-line rounded-card bg-surface shadow-card" data-testid="history-month-list">
      {of.map(row)}
    </ul>
  );
  const group = ([month, of]: [string, ParentRow[]], few: boolean) => (
    <div key={month} className="space-y-1.5" data-testid="history-month" data-month={month}>
      <h3 className="text-body-strong text-ink-2">{monthName(month, locale)}</h3>
      {list(few ? of.slice(0, FIRST) : of)}
      {few && of.length > FIRST && (
        <SeeMore label={td("restOfMonth", { n: of.length - FIRST })} testId="history-rest">
          {list(of.slice(FIRST))}
        </SeeMore>
      )}
    </div>
  );

  return (
    <>
      <section className="space-y-1" aria-labelledby="this-month">
        <h2 id="this-month" className="font-display text-h2 text-ink">{t("monthTitle")}</h2>
        <p className="text-body text-ink" data-testid="month-summary">
          {/* V2a: value > label: the two counts in Baloo H2, same words in both languages. */}
          {main.split(/(\d+)/).map((part, i) => (i % 2 ? <span key={i} className="num-value text-h2">{part}</span> : part))}
          {rest && <span className="text-small text-ink-2">{[" ", rest].join("· ")}</span>}
        </p>
        {m.makeups > 0 && <p className="text-small text-ink-2" data-testid="makeups-month">{t("makeupsMonth", { n: m.makeups })}</p>}
      </section>
      <section className="space-y-2" aria-labelledby="history">
        <h2 id="history" className="font-display text-h2 text-ink">{t("historyTitle")}</h2>
        {rows.length === 0 ? (
          <div className="rounded-card bg-surface p-4 shadow-card">
            <p className="text-body-strong text-ink">{t("emptyTitle")}</p>
            <ul className="mt-1 list-disc space-y-1 pl-5 text-small text-ink-2">
              <li>{t("emptyTip1")}</li>
              <li>{t("emptyTip2")}</li>
            </ul>
          </div>
        ) : (
          <div className="space-y-3" data-testid="history">
            {recent.map((x) => group(x, true))}
            {older.length > 0 && (
              <SeeMore label={td("older")} testId="history-older">
                <div className="space-y-3">{older.map((x) => group(x, false))}</div>
              </SeeMore>
            )}
          </div>
        )}
      </section>
    </>
  );
}

/** S10d: rows (newest first) grouped by calendar month, newest month first. */
function byMonth(rows: ParentRow[]): [string, ParentRow[]][] {
  const out = new Map<string, ParentRow[]>();
  for (const r of rows) out.set(r.date.slice(0, 7), [...(out.get(r.date.slice(0, 7)) ?? []), r]);
  return [...out];
}
