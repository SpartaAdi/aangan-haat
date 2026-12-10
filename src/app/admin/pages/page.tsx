import { loadAdminGate } from "@/lib/admin/session";
import { adminT as t } from "@/lib/admin/t";
import { adminDay, card, td, th } from "@/lib/admin/ui";
import { PAGE_REASONS, pagePath } from "@/lib/host/rules";
import { createSupabaseServer } from "@/lib/supabase/server";
import { PageControls, type PageStrings } from "./PageControls";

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

/** /admin/pages (S4): host pages, live first. Pause / resume / unpublish with a reason the host sees. */
export default async function AdminPagesPage() {
  if ((await loadAdminGate()).gate !== "ok") return null;
  const { data } = await (await createSupabaseServer()).rpc("admin_page_list");
  const rows = (data ?? []) as Row[];
  const strings: PageStrings = {
    pause: t("pages.pause"),
    resume: t("pages.resume"),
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

  return (
    <div className="space-y-4">
      <h1 className="font-display text-h1 text-ink">{t("pages.title")}</h1>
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
                    {r.status_note && <span className="block break-words text-small text-ink-3">{r.status_note}</span>}
                  </td>
                  <td data-label={t("pages.col.photos")} className={`${td} text-small`}>{t("pages.photosCount", { live: r.photos_live, pending: r.photos_pending })}</td>
                  <td className={`${td} w-[340px]`}>
                    <PageControls id={r.business_id} status={r.status} strings={strings} />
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
