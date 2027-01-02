import { withWords } from "@/i18n/words";
import Link from "next/link";
import { loadDrafts } from "@/lib/admin/drafts";
import { loadAdminGate } from "@/lib/admin/session";
import { adminT as t } from "@/lib/admin/t";
import { adminDay, card, td, th } from "@/lib/admin/ui";

/** /admin/drafts (S3b): private drafts, unclaimed first (flagged "Not mine" at the top). */
async function DraftsPage() {
  if ((await loadAdminGate()).gate !== "ok") return null;
  const drafts = await loadDrafts();
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1">
          <h1 className="font-display text-h1 text-ink">{t("drafts.title")}</h1>
          <p className="max-w-3xl text-small text-ink-3">{t("drafts.intro")}</p>
        </div>
        <Link href="/admin/drafts/new" className="pressable inline-flex min-h-11 items-center rounded-card bg-brand px-4 text-body font-semibold text-white">
          {t("drafts.new")}
        </Link>
      </div>
      {drafts.length === 0 ? (
        <p className={`${card} p-6 text-body text-ink-2`}>{t("drafts.empty")}</p>
      ) : (
        <div tabIndex={0} role="region" aria-label={t("common.table")} className={`${card} overflow-x-auto`}>
          <table className="stack-table w-full min-w-[900px] border-collapse">
            <thead className="border-b border-line">
              <tr>
                {(["business", "tower", "source", "seen", "expires", "link"] as const).map((c) => (
                  <th key={c} className={th}>{t(`drafts.col.${c}`)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {drafts.map((d) => (
                <tr key={d.id} className="border-b border-line last:border-0" data-testid="draft-row">
                  <td className={td}>
                    <Link href={`/admin/drafts/${d.id}`} className="block break-words font-semibold text-brand underline-offset-4 hover:underline">
                      {d.name}
                    </Link>
                    <span className="block text-small text-ink-3">{t(`common.type.${d.type}`)}</span>
                    {d.flagged_not_mine_at && <span className="block text-small font-semibold text-danger">{t("drafts.flagged")}</span>}
                    {d.claim_asked && <span className="block text-small font-semibold text-warn">{t("drafts.asked")}</span>}
                  </td>
                  <td data-label={t("drafts.col.tower")} className={td}>{d.tower ?? t("common.dash")}</td>
                  <td data-label={t("drafts.col.source")} className={`${td} text-small`}>{t(`drafts.source.${d.source}`)}</td>
                  <td data-label={t("drafts.col.seen")} className={`${td} whitespace-nowrap text-small`}>{adminDay(d.seen_on)}</td>
                  <td data-label={t("drafts.col.expires")} className={`${td} whitespace-nowrap text-small`}>{d.expires_at ? adminDay(d.expires_at) : t("common.dash")}</td>
                  <td data-label={t("drafts.col.link")} className={`${td} text-small`} data-testid="link-state">
                    {d.link_state === "claimed"
                      ? t("drafts.claimedBy", { name: d.owner_name ?? t("common.dash") })
                      : d.link_state === "live" && d.link_expires_at
                        ? t("drafts.link.live", { date: adminDay(d.link_expires_at) })
                        : t(`drafts.link.${d.link_state}`)}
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

export default withWords("app/admin/drafts/page", DraftsPage);
