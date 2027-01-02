import { withWords } from "@/i18n/words";
import { loadAdminGate } from "@/lib/admin/session";
import { adminT as t } from "@/lib/admin/t";
import { adminDay, card, td, th } from "@/lib/admin/ui";
import { displayRating } from "@/components/aangan/ListingCardView";
import { PAGE_REASONS, pagePath } from "@/lib/host/rules";
import { createSupabaseServer } from "@/lib/supabase/server";
import { loadAdminEvents } from "@/lib/events/load";
import { loadAdminFamilies } from "@/lib/families/load";
import { loadAdminLevels } from "@/lib/levels/load";
import { loadAdminRatings } from "@/lib/trust/load";
import { HIDE_REASONS, type AdminRatings } from "@/lib/trust/rules";
import { ReadyHosts } from "../ReadyHosts";
import { PageChecks } from "./PageChecks";
import { PageControls, type PageStrings } from "./PageControls";
import { StarsControl, TrustSwitch, type StarsStrings } from "./TrustControls";

type Row = {
  business_id: string;
  name: string;
  type: string;
  tower: string | null;
  status: "draft" | "live" | "paused";
  page_code: string;
  status_reason: string | null;
  status_note: string | null;
  published_at: string | null;
  owner_name: string | null;
  photos_live: number;
  photos_pending: number;
};

/** S-AUDIT 2a: a page that is closed, waiting for you, or whose account is being deleted. */
type Flags = { business_id: string; stop_reason: (typeof PAGE_REASONS)[number] | null; stop_note: string | null; closed_at: string | null; leaving_on: string | null };

/** S13e: totals and ratings per day (a sudden burst is the sign of organised ones). Never a name or a single rating. */
function Ratings({ r }: { r: AdminRatings["pages"][string] | undefined }) {
  if (!r || (r.n === 0 && !r.hidden)) return <span className="block text-ink-3">{t("pages.trust.none")}</span>;
  return (
    <>
      <span className="block">{r.n > 0 && r.avg !== null ? t("pages.trust.line", { n: r.n, avg: displayRating(r.avg) }) : t("pages.trust.none")}</span>
      {r.hidden && <span className="block font-semibold text-warn-ink">{t("pages.trust.hiddenNow", { reason: t(`pages.trust.reason.${r.hidden}`) })}</span>}
      {r.days.length > 0 && (
        <details>
          <summary className="inline-flex min-h-11 cursor-pointer items-center text-brand underline underline-offset-4">{t("pages.trust.days")}</summary>
          <ul>
            {r.days.map((d) => (
              <li key={d.date}>{t("pages.trust.dayLine", { date: adminDay(d.date), n: d.n })}</li>
            ))}
          </ul>
        </details>
      )}
    </>
  );
}

function PageFlags({ f }: { f: Flags | undefined }) {
  if (!f) return null;
  return (
    <>
      {f.closed_at && <span className="block text-small text-ink-3">{t("pages.closedOn", { date: adminDay(f.closed_at) })}</span>}
      {f.leaving_on && <span className="block text-small text-ink-3">{t("pages.leavingOn", { date: adminDay(f.leaving_on) })}</span>}
      {f.stop_reason && <span className="block text-small font-semibold text-warn-ink" data-testid="admin-page-stopped">{t("pages.stopped", { reason: t(`pages.reason.${f.stop_reason}`) })}</span>}
    </>
  );
}

/** /admin/pages (S4): host pages, live first. Pause / resume / unpublish with a reason the host sees. */
async function AdminPagesPage() {
  if ((await loadAdminGate()).gate !== "ok") return null;
  const s = await createSupabaseServer();
  const [{ data }, flagged, trust, levels, families, events] = await Promise.all([s.rpc("admin_page_list"), s.rpc("admin_page_flags"), loadAdminRatings(), loadAdminLevels(), loadAdminFamilies(), loadAdminEvents()]);
  const rows = (data ?? []) as Row[];
  const flags = new Map(((flagged.data ?? []) as Flags[]).map((f) => [f.business_id, f]));
  const strings: PageStrings = {
    pause: t("pages.pause"),
    resume: t("pages.resume"),
    lift: t("pages.lift"),
    unpublish: t("pages.unpublish"),
    reasonLabel: t("pages.reasonLabel"),
    reasons: Object.fromEntries(PAGE_REASONS.map((r) => [r, t(`pages.reason.${r}`)])) as PageStrings["reasons"],
    noteLabel: t("pages.noteLabel"),
    confirmPause: t("pages.confirmPause"),
    confirmUnpublish: t("pages.confirmUnpublish"),
    cancel: t("pages.cancel"),
    working: t("pages.working"),
    failed: t("pages.failed"),
    resumeFailed: t("pages.resumeFailed"),
  };
  const stars: StarsStrings = {
    hide: t("pages.trust.hide"),
    show: t("pages.trust.show"),
    hideConfirm: t("pages.trust.hideConfirm"),
    reasonLabel: t("pages.trust.reasonLabel"),
    reasons: Object.fromEntries(HIDE_REASONS.map((r) => [r, t(`pages.trust.reason.${r}`)])) as StarsStrings["reasons"],
    cancel: t("pages.cancel"),
    working: t("pages.working"),
    failed: t("pages.failed"),
  };

  return (
    <div className="space-y-4">
      <h1 className="font-display text-h1 text-ink">{t("pages.title")}</h1>
      <ReadyHosts />
      <PageChecks />
      <section className={`${card} space-y-3 p-4`} aria-labelledby="trust-h" data-testid="trust-switches">
        <h2 id="trust-h" className="text-body-strong text-ink">{t("pages.trust.title")}</h2>
        {trust && levels !== null && families !== null && events ? (
          ([["ratings", trust.ratings], ["recommendations", trust.recommendations], ["levels", levels], ["families", families], ["events", events.on], ["competitions", !!events.competitions]] as const).map(([k, on]) => (
            <div key={k} className="space-y-2" data-testid={`switch-${k}`}>
              <p className="break-words text-body text-ink">{t(k === "competitions" && on && !events.on ? "pages.trust.competitionsWait" : `pages.trust.${k}${on ? "On" : "Off"}`)}</p>
              <TrustSwitch name={k} on={on} labels={{ next: t(`pages.trust.${k}Turn${on ? "Off" : "On"}`), working: t("pages.working"), failed: t("pages.failed") }} />
            </div>
          ))
        ) : (
          <p role="alert" className="text-body text-danger">{t("pages.trust.unavailable")}</p>
        )}
      </section>
      {/* S13d1: events and counts. Never who is going. */}
      {events && events.events.length > 0 && (
        <details className={`${card} p-4`} data-testid="admin-events">
          <summary className="inline-flex min-h-11 cursor-pointer items-center text-body font-semibold text-brand underline underline-offset-4">{t("pages.events.title", { n: events.events.length })}</summary>
          <ul className="divide-y divide-line">
            {events.events.map((e) => (
              <li key={e.id} className="break-words py-2 text-body text-ink">
                {e.name}
                <span className="block text-small text-ink-2">
                  {[e.page, adminDay(e.date), e.status === "cancelled" ? t("pages.events.cancelled") : null, e.people === null ? t("pages.events.gone") : t("pages.events.counts", { going: e.people, interested: e.interested ?? 0 })].filter(Boolean).join(" · ")}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
      <p className="text-small text-ink-3">{t("pages.hint")}</p>
      {rows.length === 0 ? (
        <p className={`${card} p-6 text-body text-ink-2`}>{t("pages.empty")}</p>
      ) : (
        <div tabIndex={0} role="region" aria-label={t("common.table")} className={`${card} overflow-x-auto`}>
          <table className="stack-table w-full min-w-[900px] border-collapse">
            <thead className="border-b border-line">
              <tr>
                <th className={th}>{t("pages.col.page")}</th>
                <th className={th}>{t("pages.col.host")}</th>
                <th className={th}>{t("pages.col.status")}</th>
                <th className={th}>{t("pages.col.photos")}</th>
                <th className={th}>{t("pages.trust.col")}</th>
                <th className={th}>{t("pages.col.actions")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.business_id} className="border-b border-line last:border-0" data-testid="admin-page-row">
                  <td className={td}>
                    <span className="block break-words font-semibold">{r.name}</span>
                    <span className="block text-small text-ink-3">{[r.tower, r.page_code].filter(Boolean).join(" · ")}</span>
                    {r.status !== "draft" && (
                      <a href={pagePath(r.page_code, r.name)} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-small text-brand underline underline-offset-4">
                        {t("pages.open")}
                      </a>
                    )}
                  </td>
                  <td data-label={t("pages.col.host")} className={`${td} break-words`}>{r.owner_name ?? "—"}</td>
                  <td data-label={t("pages.col.status")} className={td}>
                    <span className={r.status === "live" ? "font-semibold text-success" : r.status === "paused" ? "font-semibold text-warn" : "text-ink-2"}>{t(`pages.status.${r.status}`)}</span>
                    {r.status === "live" && r.published_at && <span className="block text-small text-ink-3">{t("pages.since", { date: adminDay(r.published_at) })}</span>}
                    {r.status_reason && <span className="block text-small text-ink-3">{t(`pages.reason.${r.status_reason as (typeof PAGE_REASONS)[number]}`)}</span>}
                    <PageFlags f={flags.get(r.business_id)} />
                    {r.status_note && <span className="block break-words text-small text-ink-3">{r.status_note}</span>}
                  </td>
                  <td data-label={t("pages.col.photos")} className={`${td} text-small`}>{t("pages.photosCount", { live: r.photos_live, pending: r.photos_pending })}</td>
                  <td data-label={t("pages.trust.col")} className={`${td} text-small`} data-testid="admin-ratings">
                    <Ratings r={trust?.pages[r.business_id]} />
                    {r.type === "class" && r.status !== "draft" && <StarsControl id={r.business_id} hidden={!!trust?.pages[r.business_id]?.hidden} strings={stars} />}
                  </td>
                  <td className={`${td} w-[340px]`}>
                    <PageControls id={r.business_id} status={r.status} stopped={!!flags.get(r.business_id)?.stop_reason} strings={strings} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default withWords("app/admin/pages/page", AdminPagesPage);
