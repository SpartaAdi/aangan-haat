import { withWords } from "@/i18n/words";
import { ExternalLink } from "lucide-react";
import { loadAdminGate } from "@/lib/admin/session";
import { adminDate, adminT as t } from "@/lib/admin/t";
import { card, td, th } from "@/lib/admin/ui";
import { createSupabaseServer } from "@/lib/supabase/server";
import { ReadyHosts } from "../ReadyHosts";
import { PhoneReveal } from "../PhoneReveal";
import { phoneWhy } from "../phone-why";
import { decideFssai } from "./actions";

export const dynamic = "force-dynamic";

type Row = {
  business_id: string;
  business_name: string;
  page_code: string;
  business_status: string;
  fssai_no: string;
  fssai_status: "pending" | "checked" | "rejected";
  owner_name: string | null;
  /** The last 4 digits, "…1234" (S-AUDIT 2a). */
  owner_phone: string | null;
  submitted_at: string | null;
  decided_at: string | null;
  reason: "not_found" | "name_mismatch" | "expired" | "other" | null;
  reason_note: string | null;
};

const FOSCOS = "https://foscos.fssai.gov.in";
const field = "min-h-11 rounded-chip border-[1.5px] border-field bg-surface px-2 text-body text-ink";

/** /admin/fssai (S11a, Q6a): food pages whose FSSAI number waits for a hand check on FoSCoS. Oldest first. */
async function FssaiQueuePage({ searchParams }: { searchParams: Promise<{ ok?: string; e?: string }> }) {
  if ((await loadAdminGate()).gate !== "ok") return null;
  const supabase = await createSupabaseServer();
  const [open, done, sp] = await Promise.all([supabase.rpc("admin_fssai_list", { p_open: true }), supabase.rpc("admin_fssai_list", { p_open: false }), searchParams]);
  const waiting = (open.data ?? []) as Row[];
  const recent = ((done.data ?? []) as Row[]).slice(0, 50);
  return (
    <div className="space-y-10">
      <ReadyHosts />
      <section className="space-y-3">
        <h1 className="font-display text-h1 text-ink">{t("fssai.title")}</h1>
        <p className="text-small text-ink-3">{t("fssai.intro")}</p>
        <a href={FOSCOS} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 font-semibold text-brand underline underline-offset-4">
          {t("fssai.check")}
          <ExternalLink className="size-4" aria-hidden />
        </a>
        {sp.ok === "1" && <p role="status" className="font-semibold text-success">{t("fssai.saved")}</p>}
        {sp.e && <p role="alert" className="font-semibold text-danger">{sp.e === "needNote" ? t("fssai.needNote") : t("fssai.failed")}</p>}
        <h2 className="font-display text-h2 text-ink">{t("fssai.open")}</h2>
        {waiting.length === 0 ? (
          <p className={`${card} p-6 text-body text-ink-2`}>{t("fssai.empty")}</p>
        ) : (
          <div tabIndex={0} role="region" aria-label={t("common.table")} className={`${card} overflow-x-auto`}>
            <table className="stack-table w-full min-w-[900px] border-collapse">
              <thead className="border-b border-line">
                <tr>{(["when", "page", "owner", "number", "actions"] as const).map((c) => <th key={c} className={th}>{t(`fssai.col.${c}`)}</th>)}</tr>
              </thead>
              <tbody>
                {waiting.map((r) => (
                  <tr key={r.business_id} className="border-b border-line align-top" data-testid="fssai-row">
                    <td className={td}>{r.submitted_at ? adminDate(r.submitted_at) : ""}</td>
                    <td className={td}>
                      <span className="break-words font-semibold">{r.business_name}</span>
                      <span className="block text-small text-ink-3">{r.page_code} · {r.business_status}</span>
                    </td>
                    <td className={td}>
                      {r.owner_name}
                      {r.owner_phone && <PhoneReveal kind="fssai" id={r.business_id} masked={r.owner_phone} {...phoneWhy("fssai")} />}
                    </td>
                    <td className={`${td} font-mono tabular-nums`} data-testid="fssai-no">{r.fssai_no}</td>
                    <td className={td}>
                      <form action={decideFssai} className="flex flex-wrap items-center gap-2">
                        <input type="hidden" name="business" value={r.business_id} />
                        <button type="submit" name="decision" value="checked" className="pressable min-h-11 rounded-chip bg-success px-3 font-semibold text-white" data-testid="fssai-approve">
                          {t("fssai.approve")}
                        </button>
                        <select name="reason" aria-label={t("fssai.reason")} className={field} defaultValue="not_found" data-testid="fssai-reason">
                          {(["not_found", "name_mismatch", "expired", "other"] as const).map((k) => (
                            <option key={k} value={k}>{t(`fssai.reasons.${k}`)}</option>
                          ))}
                        </select>
                        <input name="note" aria-label={t("fssai.note")} placeholder={t("fssai.note")} maxLength={300} className={field} data-testid="fssai-note" />
                        <button type="submit" name="decision" value="rejected" className="pressable min-h-11 rounded-pill border-[1.5px] border-danger px-3 font-semibold text-danger" data-testid="fssai-reject">
                          {t("fssai.reject")}
                        </button>
                      </form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      {recent.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-display text-h2 text-ink">{t("fssai.done")}</h2>
          <ul className={`${card} divide-y divide-line`}>
            {recent.map((r) => (
              <li key={r.business_id} className="p-3 text-body" data-testid="fssai-done">
                <span className="font-semibold">{r.business_name}</span> · <span className="font-mono">{r.fssai_no}</span> ·{" "}
                {t(`fssai.status.${r.fssai_status}`)}
                {r.reason ? ` · ${t(`fssai.reasons.${r.reason}`)}` : ""}
                {r.decided_at ? ` · ${adminDate(r.decided_at)}` : ""}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

export default withWords("app/admin/fssai/page", FssaiQueuePage);
