import { withWords } from "@/i18n/words";
import { loadAdminGate } from "@/lib/admin/session";
import { adminDate, adminT as t } from "@/lib/admin/t";
import { card, requestNow, span, td, th } from "@/lib/admin/ui";
import { pagePath } from "@/lib/host/rules";
import { createSupabaseServer } from "@/lib/supabase/server";
import { adminReportDecide } from "../report-actions";

type R = {
  id: string;
  ref: number;
  business_id: string | null;
  page_name: string;
  page_code: string | null;
  page_status: "live" | "paused" | "draft" | "closed" | null;
  reason: "child_safety" | "misleading" | "food_safety" | "other";
  note: string | null;
  auto_paused: boolean;
  status: "open" | "closed";
  outcome: "resumed" | "kept_paused" | "unpublished" | "no_action" | null;
  created_at: string;
  respond_by: string;
  closed_at: string | null;
  pause_skipped: "page_hold" | "reporter_hold" | null;
  overdue: boolean;
};

const btn = "inline-flex min-h-11 items-center rounded-chip border-[1.5px] px-3 text-body font-semibold";

/**
 * /admin/reports (S12a Part 6): open reports first, child safety first, by the clock. Never the reporter.
 * S12c: why a child-safety report didn't pause (page or reporter on hold, red) and "Overdue" past the 6/24 h clock.
 */
async function ReportsPage({ searchParams }: { searchParams: Promise<{ done?: string; e?: string }> }) {
  if ((await loadAdminGate()).gate !== "ok") return null;
  const [{ data }, sp] = await Promise.all([(await createSupabaseServer()).rpc("admin_page_reports_v2"), searchParams]);
  const rows = (data ?? []) as R[];
  const now = requestNow();

  const clock = (r: R) => {
    if (r.status === "closed") return <span className="text-ink-2">{t("reports.closed", { time: adminDate(r.closed_at ?? r.created_at), outcome: t(`reports.outcome.${r.outcome ?? "no_action"}`) })}</span>;
    const left = Date.parse(r.respond_by) - now;
    const late = r.overdue || left < 0;
    return (
      <span className={late || r.reason === "child_safety" ? "font-semibold text-danger" : "text-ink-2"} data-testid={late ? "report-late" : "report-clock"}>
        {late && <span className="mb-1 block w-fit rounded-chip bg-danger px-2 text-small font-semibold text-surface" data-testid="report-overdue">{t("reports.overdue")}</span>}
        {t("reports.respondBy", { time: adminDate(r.respond_by), left: late ? t("reports.late", { time: span(Math.min(left, 0)) }) : t("reports.left", { time: span(left) }) })}
      </span>
    );
  };

  const act = (r: R, action: "resume" | "keep" | "unpublish" | "no_action", danger = false, label: "pause" | "keepOff" | null = null) => (
    <form action={adminReportDecide}>
      <input type="hidden" name="id" value={r.id} />
      <input type="hidden" name="action" value={action} />
      <button type="submit" className={`${btn} ${danger ? "border-danger text-danger" : "border-brand text-brand"}`} data-testid={`report-${action}`}>
        {t(`reports.act.${label ?? action}`)}
      </button>
    </form>
  );

  return (
    <section className="space-y-4">
      <h1 className="font-display text-h1 text-ink">{t("reports.title")}</h1>
      <p className="text-small text-ink-3">{t("reports.intro")}</p>
      {sp.done && <p role="status" className="rounded-card bg-success-tint p-3 text-body font-semibold text-success-ink" data-testid="reports-done">{t("reports.done", { count: Number(sp.done) || 0 })}</p>}
      {sp.e && <p role="alert" className="rounded-card bg-danger-tint p-3 text-body font-semibold text-danger">{t("reports.failed")}</p>}
      {rows.length === 0 ? (
        <p className={`${card} p-6 text-body text-ink-2`}>{t("reports.empty")}</p>
      ) : (
        <div tabIndex={0} role="region" aria-label={t("common.table")} className={`${card} overflow-x-auto`}>
          <table className="stack-table w-full min-w-[1000px] border-collapse">
            <thead className="border-b border-line">
              <tr>{(["ref", "page", "report", "clock", "actions"] as const).map((c) => <th key={c} className={th}>{t(`reports.col.${c}`)}</th>)}</tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-b border-line last:border-0" data-testid="report-row" data-reason={r.reason} data-status={r.status}>
                  <td className={`${td} whitespace-nowrap`}>
                    <span className="block font-display text-h2">{t("reports.ref", { ref: String(r.ref) })}</span>
                    <span className="block text-small text-ink-3">{adminDate(r.created_at)}</span>
                  </td>
                  <td data-label={t("reports.col.page")} className={`${td} break-words`}>
                    <span className="block font-semibold">{r.page_name}</span>
                    {r.page_code && r.page_status !== "closed" ? (
                      <a href={pagePath(r.page_code, r.page_name)} className="text-small text-brand underline underline-offset-4">{t("reports.open")}</a>
                    ) : (
                      <span className="text-small text-ink-3">{t("reports.gone")}</span>
                    )}
                  </td>
                  <td data-label={t("reports.col.report")} className={td}>
                    <span className={`block text-small font-semibold ${r.reason === "child_safety" ? "text-danger" : "text-ink-2"}`}>{t(`reports.reason.${r.reason}`)}</span>
                    <span className="block whitespace-pre-wrap break-words">{r.note ?? t("reports.noNote")}</span>
                    {r.auto_paused && <span className="mt-1 block text-small text-ink-2">{t("reports.paused")}</span>}
                    {r.pause_skipped && r.status === "open" && (
                      <span className="mt-1 block text-small font-semibold text-danger" data-testid="report-held" data-skipped={r.pause_skipped}>
                        {t(r.pause_skipped === "reporter_hold" ? "reports.heldReporter" : "reports.held")}
                      </span>
                    )}
                  </td>
                  <td data-label={t("reports.col.clock")} className={`${td} w-[220px] text-small`}>{clock(r)}</td>
                  <td className={`${td} w-[300px]`}>
                    {r.status === "open" && (
                      <div className="flex flex-wrap gap-2">
                        {r.page_status === "paused" && act(r, "resume")}
                        {r.page_status === "paused" && act(r, "keep")}
                        {r.page_status === "live" && act(r, "keep", false, "pause")}
                        {(r.page_status === "draft" || r.page_status === "closed") && act(r, "keep", false, "keepOff")}
                        {(r.page_status === "paused" || r.page_status === "live") && act(r, "unpublish", true)}
                        {act(r, "no_action")}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export default withWords("app/admin/reports/page", ReportsPage);
