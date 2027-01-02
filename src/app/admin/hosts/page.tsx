import { withWords } from "@/i18n/words";
import { loadHostBoard } from "@/lib/admin/host-board";
import { loadAdminGate } from "@/lib/admin/session";
import { adminT as t } from "@/lib/admin/t";
import { adminDay, card, messageStrings, requestNow, span, td, th } from "@/lib/admin/ui";
import { createSupabaseServer } from "@/lib/supabase/server";
import { MessageButton } from "../MessageButton";

/**
 * /admin/hosts (S13g1): which hosts may need a call. Read-only, flagged pages on top. Counts and dates only: no score,
 * no ranking, no parent's or child's name, no number or flat. Opening WhatsApp writes the phone opening to audit_log.
 */
async function AdminHostsPage() {
  if ((await loadAdminGate()).gate !== "ok") return null;
  const rows = await loadHostBoard(await createSupabaseServer());
  const now = requestNow();
  const strings = messageStrings();
  return (
    <div className="space-y-4">
      <h1 className="font-display text-h1 text-ink">{t("hosts.title")}</h1>
      <p className="text-small text-ink-3">{t("hosts.hint")}</p>
      {rows === null ? (
        <p role="alert" className={`${card} p-6 text-body text-danger`}>{t("hosts.failed")}</p>
      ) : rows.length === 0 ? (
        <p className={`${card} p-6 text-body text-ink-2`}>{t("hosts.empty")}</p>
      ) : (
        <div tabIndex={0} role="region" aria-label={t("common.table")} className={`${card} overflow-x-auto`}>
          <table className="stack-table w-full min-w-[900px] border-collapse">
            <thead className="border-b border-line">
              <tr>
                {(["page", "why", "host", "status", "students", "trials", "attendance", "contact"] as const).map((k) => (
                  <th key={k} className={th}>{t(`hosts.col.${k}`)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-b border-line last:border-0" data-testid="admin-host-row" data-flags={r.flags.join(" ")}>
                  <td className={td}>
                    <span className="block break-words font-semibold">{r.name}</span>
                    <span className="block text-small text-ink-3">{[t(`common.type.${r.type}`), r.tower ?? t("hosts.noTower")].join(" · ")}</span>
                  </td>
                  <td data-label={t("hosts.col.why")} className={td}>
                    {r.flags.length === 0 ? (
                      <span className="text-ink-3">{t("common.dash")}</span>
                    ) : (
                      <span className="flex flex-wrap gap-1">
                        {r.flags.map((f) => (
                          <span key={f} className="rounded-chip bg-chip-neutral px-2 py-0.5 text-small font-semibold text-ink">{t(`hosts.flag.${f}`)}</span>
                        ))}
                      </span>
                    )}
                  </td>
                  <td data-label={t("hosts.col.host")} className={`${td} break-words`}>{r.host ?? t("common.dash")}</td>
                  <td data-label={t("hosts.col.status")} className={td}>{t(`pages.status.${r.status}`)}</td>
                  <td data-label={t("hosts.col.students")} className={td}>{r.students}</td>
                  <td data-label={t("hosts.col.trials")} className={td}>
                    {r.waiting === 0 ? t("hosts.none") : r.waiting}
                    {r.oldest && <span className="block text-small text-ink-3">{t("hosts.oldest", { time: span(now - Date.parse(r.oldest)) })}</span>}
                  </td>
                  <td data-label={t("hosts.col.attendance")} className={td}>{r.last_class ? adminDay(`${r.last_class}T12:00:00+05:30`) : t("hosts.never")}</td>
                  <td className={`${td} w-[280px]`}>
                    {r.has_phone ? <MessageButton target={{ kind: "host", id: r.id }} label={t("hosts.message")} strings={strings} /> : <span className="text-small text-ink-3">{t("common.noPhone")}</span>}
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

export default withWords("app/admin/hosts/page", AdminHostsPage);
