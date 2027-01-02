import { withWords } from "@/i18n/words";
import { createSupabaseServer } from "@/lib/supabase/server";
import { adminDate, adminST, adminT as t } from "@/lib/admin/t";
import { loadAdminGate } from "@/lib/admin/session";
import { ReadyHosts } from "../ReadyHosts";
import { PhoneReveal } from "../PhoneReveal";
import { QueueRow, type QueueStrings } from "../QueueRow";
import { phoneWhy } from "../phone-why";

type Item = {
  request_id: string;
  status: string;
  flat_no: string | null;
  method: "mygate" | "rent_agreement" | "maintenance_bill";
  file_kind: "image" | "pdf";
  submitted_at: string | null;
  decided_at: string | null;
  reason: "unclear" | "mismatch" | "wrong_document" | "other" | null;
  reason_note: string | null;
  file_deleted_at: string | null;
  full_name: string | null;
  /** The last 4 digits, "…1234" (S-AUDIT 2a). */
  phone: string | null;
  decided_by_name: string | null;
};

const th = "px-3 py-2 text-left text-small font-semibold text-ink-2";
const td = "px-3 py-3 align-top text-body text-ink";

/** Flat checks: waiting (oldest first) + recent decisions. */
async function AdminFlatsPage() {
  // The layout shows the code screen instead; the database would refuse the reads anyway.
  if ((await loadAdminGate()).gate !== "ok") return null;
  const supabase = await createSupabaseServer();
  const [open, done] = await Promise.all([
    supabase.rpc("admin_verification_list", { p_open: true }),
    supabase.rpc("admin_verification_list", { p_open: false }),
  ]);
  const waiting = (open.data ?? []) as Item[];
  const recent = ((done.data ?? []) as Item[]).slice(0, 50);

  const strings: QueueStrings = {
    open: t("flats.open"),
    opening: t("flats.opening"),
    openAgain: t("flats.openAgain"),
    openFailed: t("flats.openFailed"),
    popupBlocked: t("flats.popupBlocked"),
    approve: t("flats.approve"),
    reject: t("flats.reject"),
    reasonLabel: t("flats.reasonLabel"),
    reasons: { unclear: t("flats.reason.unclear"), mismatch: t("flats.reason.mismatch"), wrong_document: t("flats.reason.wrong_document"), other: t("flats.reason.other") },
    noteLabel: t("flats.noteLabel"),
    notePlaceholder: t("flats.notePlaceholder"),
    confirmReject: t("flats.confirmReject"),
    cancel: t("flats.cancel"),
    close: t("flats.close"),
    working: t("flats.working"),
    fileDeleted: t("flats.fileDeleted"),
    approved: t("flats.approved"),
    rejected: t("flats.rejected"),
    whatsapp: t("flats.whatsapp"),
    noPhone: t("flats.noPhone"),
    problems: {
      delete_failed: t("flats.deleteFailed"),
      save_failed: t("flats.saveFailed"),
      gone: t("flats.gone"),
      need_note: t("flats.needNote"),
      not_admin: t("flats.notAdmin"),
      failed: t("flats.saveFailed"),
    },
    why: {
      ask: adminST("why.fileAsk"),
      logged: adminST("why.logged"),
      cancel: adminST("why.cancel"),
      reasons: (["check_flat", "second_look", "they_asked"] as const).map((key) => ({ key, label: adminST(`why.file.${key}`) })),
    },
  };

  return (
    <div className="space-y-10">
      <ReadyHosts />
      <section className="space-y-3">
        <div className="flex flex-wrap items-baseline gap-x-4">
          <h1 className="font-display text-h1 text-ink">{t("flats.title")}</h1>
          <p className="text-body font-semibold text-ink-2">{t("flats.waiting", { count: waiting.length })}</p>
        </div>
        <p className="text-small text-ink-3">{t("flats.waitingHint")}</p>
        <p className="text-small font-semibold text-ink-2" data-testid="no-download">{t("flats.noDownload")}</p>
        {waiting.length === 0 ? (
          <p className="rounded-card bg-surface p-6 text-body text-ink-2 shadow-card">{t("flats.empty")}</p>
        ) : (
          <div tabIndex={0} role="region" aria-label={t("common.table")} className="overflow-x-auto rounded-card bg-surface shadow-card">
            <table className="stack-table w-full min-w-[860px] border-collapse">
              <thead className="border-b border-line">
                <tr>
                  <th className={th}>{t("flats.col.person")}</th>
                  <th className={th}>{t("flats.col.flat")}</th>
                  <th className={th}>{t("flats.col.method")}</th>
                  <th className={th}>{t("flats.col.sent")}</th>
                  <th className={th}>{t("flats.col.actions")}</th>
                </tr>
              </thead>
              <tbody>
                {waiting.map((r) => (
                  <tr key={r.request_id} className="border-b border-line last:border-0" data-testid="flat-check">
                    <td className={td}>
                      <span className="block break-words font-semibold">{r.full_name ?? "—"}</span>
                      {r.phone ? <PhoneReveal kind="flat_check" id={r.request_id} masked={r.phone} {...phoneWhy("flat_check")} /> : <span className="block text-small text-ink-3">{t("flats.noPhone")}</span>}
                    </td>
                    <td data-label={t("flats.col.flat")} className={`${td} font-display text-h2`}>{r.flat_no}</td>
                    <td data-label={t("flats.col.method")} className={td}>
                      {t(`flats.method.${r.method}`)}
                      <span className="block text-small text-ink-3">{t(`flats.kind.${r.file_kind}`)}</span>
                    </td>
                    <td data-label={t("flats.col.sent")} className={`${td} whitespace-nowrap text-small`}>{r.submitted_at ? adminDate(r.submitted_at) : "—"}</td>
                    <td className={`${td} w-[380px]`}>
                      <QueueRow id={r.request_id} hasPhone={!!r.phone} strings={strings} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-h2 text-ink">{t("flats.recent")}</h2>
        {recent.length === 0 ? (
          <p className="text-body text-ink-2">{t("flats.recentEmpty")}</p>
        ) : (
          <div tabIndex={0} role="region" aria-label={t("common.table")} className="overflow-x-auto rounded-card bg-surface shadow-card">
            <table className="stack-table w-full min-w-[860px] border-collapse">
              <thead className="border-b border-line">
                <tr>
                  <th className={th}>{t("flats.col.person")}</th>
                  <th className={th}>{t("flats.col.flat")}</th>
                  <th className={th}>{t("flats.col.status")}</th>
                  <th className={th}>{t("flats.col.decided")}</th>
                  <th className={th}>{t("flats.col.by")}</th>
                  <th className={th}>{t("flats.col.file")}</th>
                </tr>
              </thead>
              <tbody>
                {recent.map((r) => (
                  <tr key={r.request_id} className="border-b border-line last:border-0" data-testid="flat-decided">
                    <td className={`${td} break-words`}>{r.full_name ?? "—"}</td>
                    <td data-label={t("flats.col.flat")} className={td}>{r.flat_no}</td>
                    <td data-label={t("flats.col.status")} className={td}>
                      {r.status === "approved" ? t("flats.approved") : r.status === "rejected" ? t("flats.rejected") : t("flats.expired")}
                      {r.reason && <span className="block text-small text-ink-3">{t(`flats.reasonShort.${r.reason}`)}</span>}
                      {r.reason_note && <span className="block break-words text-small text-ink-3">{r.reason_note}</span>}
                    </td>
                    <td data-label={t("flats.col.decided")} className={`${td} whitespace-nowrap text-small`}>{adminDate(r.decided_at ?? r.file_deleted_at ?? "")}</td>
                    <td data-label={t("flats.col.by")} className={`${td} break-words text-small`}>{r.decided_by_name ?? t("audit.system")}</td>
                    <td data-label={t("flats.col.file")} className={`${td} text-small text-success`}>{r.file_deleted_at ? t("flats.fileDeleted") : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

export default withWords("app/admin/flats/page", AdminFlatsPage);
