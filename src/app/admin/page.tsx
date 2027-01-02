import { withWords } from "@/i18n/words";
import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { StatTile } from "@/components/aangan/StatTile";
import { loadGrievances } from "@/lib/admin/grievances";
import { loadHostBoard } from "@/lib/admin/host-board";
import { loadAdminGate } from "@/lib/admin/session";
import { adminST as ts, adminT as t } from "@/lib/admin/t";
import { requestNow, span } from "@/lib/admin/ui";
import { createSupabaseServer } from "@/lib/supabase/server";

type Dash = {
  accounts: number;
  hosts: number;
  drafts_imported: number;
  drafts_created: number;
  drafts_claimed: number;
  drafts_expired: number;
  drafts_flagged: number;
  flat_checks_pending: number;
  requests_open: number;
  grievances_open: number;
  grievances_overdue: number;
  photos_waiting: number;
  /** R4a: pages a host sent that wait for "Page is fine". */
  pages_sent?: number;
  photos_waiting_overdue: number;
  photos_new_post: number;
  pages_live: number;
  pages_paused: number;
  signins_week: Partial<Record<"signin_phone" | "signin_email" | "signin_google" | "pk_signin_ok", number>>;
};

const n = (v: number | undefined) => new Intl.NumberFormat("en-IN").format(v ?? 0);

/** /admin home (S3b): overdue complaints first (red), then counts only — every number from the database. */
async function AdminHome() {
  if ((await loadAdminGate()).gate !== "ok") return null;
  const supabase = await createSupabaseServer();
  const [dash, griev, reps, csp, board] = await Promise.all([
    supabase.rpc("admin_dashboard"),
    loadGrievances(supabase, "overdue"),
    supabase.rpc("admin_page_reports_v2"),
    supabase.rpc("admin_csp_reports"),
    loadHostBoard(supabase),
  ]);
  // S12b Part 2: CSP (Report-Only) violations, last 7 days. Should stay 0 before the policy is enforced.
  const cspRows = (csp.data ?? []) as Array<{ directive: string; blocked_host: string; n: number }>;
  const cspTotal = cspRows.reduce((a, r) => a + Number(r.n), 0);
  // S12a Part 6: open child-safety reports, red, with the 6-hour first-response clock.
  const childReports = ((reps.data ?? []) as Array<{ id: string; ref: number; page_name: string; reason: string; status: string; respond_by: string; pause_skipped: string | null }>).filter(
    (r) => r.status === "open" && r.reason === "child_safety",
  );
  const d = (dash.data ?? null) as Dash | null;
  const now = requestNow();
  // S13g2: late or not is decided once, in the database (private.grievance_late); the tiles use the same answer.
  const overdue = griev?.rows ?? [];

  if (!d) return <p className="text-body text-danger">{t("common.failed")}</p>;
  const s = d.signins_week ?? {};

  return (
    <div className="space-y-8">
      {childReports.length > 0 && (
        <section role="alert" className="space-y-2 rounded-card border-[1.5px] border-danger bg-surface p-4" data-testid="child-reports">
          <h2 className="font-display text-h2 text-danger">{t("home.reportsTitle", { count: childReports.length })}</h2>
          <ul className="space-y-1 text-body text-danger">
            {childReports.map((r) => {
              const left = Date.parse(r.respond_by) - now;
              return (
                <li key={r.id} data-skipped={r.pause_skipped ?? undefined}>
                  {t("home.reportLine", { ref: String(r.ref), page: r.page_name, left: left < 0 ? t("reports.late", { time: span(left) }) : t("reports.left", { time: span(left) }) })}
                  {r.pause_skipped && <span className="block text-small font-semibold">{t(r.pause_skipped === "reporter_hold" ? "reports.heldReporter" : "reports.held")}</span>}
                </li>
              );
            })}
          </ul>
          <Link href="/admin/reports" className="inline-flex min-h-11 items-center font-semibold text-brand underline underline-offset-4">
            {t("home.openReports")}
          </Link>
        </section>
      )}

      {overdue.length > 0 && (
        <section role="alert" className="space-y-2 rounded-card border-[1.5px] border-danger bg-surface p-4" data-testid="overdue">
          <h2 className="font-display text-h2 text-danger">{t("home.overdueTitle", { count: overdue.length })}</h2>
          <ul className="space-y-1 text-body text-danger">
            {overdue.map((g) => (
              <li key={g.id}>{t(g.status === "open" ? "home.overdueAck" : "home.overdueResolve", { ref: String(g.ref).padStart(4, "0"), late: span(now - Date.parse(g.due)) })}</li>
            ))}
          </ul>
          <Link href="/admin/grievances?view=overdue" className="inline-flex min-h-11 items-center font-semibold text-brand underline underline-offset-4">
            {t("home.openInbox")}
          </Link>
        </section>
      )}

      {d.photos_waiting_overdue > 0 && (
        <section role="alert" className="space-y-2 rounded-card border-[1.5px] border-danger bg-surface p-4" data-testid="photos-overdue">
          <h2 className="font-display text-h2 text-danger">{t("home.photosOverdue", { count: d.photos_waiting_overdue })}</h2>
          <Link href="/admin/photos" className="inline-flex min-h-11 items-center font-semibold text-brand underline underline-offset-4">
            {t("home.openPhotos")}
          </Link>
        </section>
      )}

      <div className="space-y-1">
        <h1 className="font-display text-h1 text-ink">{t("home.title")}</h1>
        <p className="text-small text-ink-3">{t("home.countsOnly")}</p>
        <p className={`text-small ${cspTotal ? "text-warn-ink" : "text-ink-3"}`} data-testid="csp-count">
          {t("home.csp", { count: cspTotal })}
          {cspRows[0] ? ` · ${t("home.cspTop", { directive: cspRows[0].directive, host: cspRows[0].blocked_host, n: n(Number(cspRows[0].n)) })}` : ""}
        </p>
      </div>

      <section className="space-y-3">
        <h2 className="font-display text-h2 text-ink">{t("home.inboxes")}</h2>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4" data-testid="dash-inboxes">
          <Link href="/admin/flats" className="pressable relative block h-full rounded-card"><StatTile value={n(d.flat_checks_pending)} label={t("home.tile.flatChecks")} className="h-full pe-8" /><ChevronRight aria-hidden className="absolute end-3 top-4 size-5 text-ink-3" /></Link>
          <Link href="/admin/requests" className="pressable relative block h-full rounded-card"><StatTile value={n(d.requests_open)} label={t("home.tile.requestsOpen")} className="h-full pe-8" /><ChevronRight aria-hidden className="absolute end-3 top-4 size-5 text-ink-3" /></Link>
          <Link href="/admin/grievances" className="pressable relative block h-full rounded-card"><StatTile value={n(griev?.counts.todo ?? d.grievances_open)} label={t("home.tile.grievancesOpen")} className="h-full pe-8" /><ChevronRight aria-hidden className="absolute end-3 top-4 size-5 text-ink-3" /></Link>
          <Link href="/admin/grievances?view=overdue" className="pressable relative block h-full rounded-card"><StatTile value={n(griev?.counts.overdue ?? d.grievances_overdue)} label={t("home.tile.grievancesOverdue")} tone={(griev?.counts.overdue ?? d.grievances_overdue) ? "warn" : "default"} className="h-full pe-8" /><ChevronRight aria-hidden className="absolute end-3 top-4 size-5 text-ink-3" /></Link>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-h2 text-ink">{t("home.pages")}</h2>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4" data-testid="dash-pages">
          <Link href="/admin/pages#check" className="pressable relative block h-full rounded-card"><StatTile value={n(d.pages_sent)} label={ts("home.pagesToCheck")} className="h-full pe-8" /><ChevronRight aria-hidden className="absolute end-3 top-4 size-5 text-ink-3" /></Link>
          <Link href="/admin/photos" className="pressable relative block h-full rounded-card"><StatTile value={n(d.photos_waiting)} label={t("home.tile.photosWaiting")} tone={d.photos_waiting_overdue ? "warn" : "default"} className="h-full pe-8" /><ChevronRight aria-hidden className="absolute end-3 top-4 size-5 text-ink-3" /></Link>
          <Link href="/admin/photos" className="pressable relative block h-full rounded-card"><StatTile value={n(d.photos_new_post)} label={t("home.tile.photosNew")} className="h-full pe-8" /><ChevronRight aria-hidden className="absolute end-3 top-4 size-5 text-ink-3" /></Link>
          <Link href="/admin/pages" className="pressable relative block h-full rounded-card"><StatTile value={n(d.pages_live)} label={t("home.tile.pagesLive")} tone="success" className="h-full pe-8" /><ChevronRight aria-hidden className="absolute end-3 top-4 size-5 text-ink-3" /></Link>
          <Link href="/admin/pages" className="pressable relative block h-full rounded-card"><StatTile value={n(d.pages_paused)} label={t("home.tile.pagesPaused")} tone={d.pages_paused ? "warn" : "default"} className="h-full pe-8" /><ChevronRight aria-hidden className="absolute end-3 top-4 size-5 text-ink-3" /></Link>
          {/* S13g1: how many pages have a flag on /admin/hosts ("—" if the list didn't load: never a made-up 0). */}
          <Link href="/admin/hosts" className="pressable relative block h-full rounded-card"><StatTile value={board ? n(board.filter((r) => r.flags.length > 0).length) : t("common.dash")} label={t("home.tile.hostsCall")} className="h-full pe-8" /><ChevronRight aria-hidden className="absolute end-3 top-4 size-5 text-ink-3" /></Link>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-h2 text-ink">{t("home.drafts")}</h2>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-5" data-testid="dash-drafts">
          <StatTile value={n(d.drafts_imported)} label={t("home.tile.draftsImported")} className="h-full" />
          <StatTile value={n(d.drafts_created)} label={t("home.tile.draftsCreated")} className="h-full" />
          <StatTile value={n(d.drafts_claimed)} label={t("home.tile.draftsClaimed")} tone="success" className="h-full" />
          <StatTile value={n(d.drafts_expired)} label={t("home.tile.draftsExpired")} className="h-full" />
          <StatTile value={n(d.drafts_flagged)} label={t("home.tile.draftsFlagged")} tone={d.drafts_flagged ? "warn" : "default"} className="h-full" />
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-h2 text-ink">{t("home.people")}</h2>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4" data-testid="dash-people">
          <StatTile value={n(d.accounts)} label={t("home.tile.accounts")} className="h-full" />
          <StatTile value={n(d.hosts)} label={t("home.tile.hosts")} className="h-full" />
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-h2 text-ink">{t("home.signins")}</h2>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4" data-testid="dash-signins">
          <StatTile value={n(s.signin_phone)} label={t("home.tile.signinPhone")} className="h-full" />
          <StatTile value={n(s.signin_email)} label={t("home.tile.signinEmail")} className="h-full" />
          <StatTile value={n(s.signin_google)} label={t("home.tile.signinGoogle")} className="h-full" />
          <StatTile value={n(s.pk_signin_ok)} label={t("home.tile.signinPasskey")} className="h-full" />
        </div>
      </section>
    </div>
  );
}

export default withWords("app/admin/page", AdminHome);
