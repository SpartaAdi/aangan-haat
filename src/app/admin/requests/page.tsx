import { withWords } from "@/i18n/words";
import Link from "next/link";
import { loadAdminGate } from "@/lib/admin/session";
import { adminDate, adminT as t } from "@/lib/admin/t";
import { card, messageStrings, td, th } from "@/lib/admin/ui";
import { createSupabaseServer } from "@/lib/supabase/server";
import { MessageButton } from "../MessageButton";
import { RequestActions } from "./RequestActions";

type Req = {
  id: string;
  kind: "make_page" | "fix_details" | "other" | "claim_confirm";
  note: string | null;
  status: "open" | "done" | "approved" | "refused";
  created_at: string;
  closed_at: string | null;
  person_name: string | null;
  has_phone: boolean;
  phone_matches: boolean;
  business_id: string | null;
  business_name: string | null;
  closed_by_name: string | null;
};

/** /admin/requests (S3b): "Ask Aangan for help" + "Ask Aangan to confirm" (claims). Oldest first. */
async function RequestsPage() {
  if ((await loadAdminGate()).gate !== "ok") return null;
  const supabase = await createSupabaseServer();
  const [open, done] = await Promise.all([supabase.rpc("admin_request_list", { p_open: true }), supabase.rpc("admin_request_list", { p_open: false })]);
  const waiting = (open.data ?? []) as Req[];
  const recent = ((done.data ?? []) as Req[]).slice(0, 50);
  const strings = messageStrings();
  const page = (r: Req) =>
    r.business_id ? (
      <Link href={`/admin/drafts/${r.business_id}`} className="break-words text-brand underline underline-offset-4">{r.business_name}</Link>
    ) : r.kind === "claim_confirm" ? t("requests.pageGone") : t("requests.noPage");

  return (
    <div className="space-y-10">
      <section className="space-y-3">
        <h1 className="font-display text-h1 text-ink">{t("requests.title")}</h1>
        <p className="text-small text-ink-3">{t("requests.intro")}</p>
        {waiting.length === 0 ? (
          <p className={`${card} p-6 text-body text-ink-2`}>{t("requests.empty")}</p>
        ) : (
          <div tabIndex={0} role="region" aria-label={t("common.table")} className={`${card} overflow-x-auto`}>
            <table className="stack-table w-full min-w-[900px] border-collapse">
              <thead className="border-b border-line">
                <tr>{(["when", "who", "what", "page", "actions"] as const).map((c) => <th key={c} className={th}>{t(`requests.col.${c}`)}</th>)}</tr>
              </thead>
              <tbody>
                {waiting.map((r) => (
                  <tr key={r.id} className="border-b border-line last:border-0" data-testid="request-row">
                    <td className={`${td} whitespace-nowrap text-small`}>{adminDate(r.created_at)}</td>
                    <td data-label={t("requests.col.who")} className={`${td} break-words font-semibold`}>{r.person_name ?? t("common.dash")}</td>
                    <td data-label={t("requests.col.what")} className={td}>
                      <span className="block font-semibold">{t(`requests.kind.${r.kind}`)}</span>
                      {r.note && <span className="block whitespace-pre-wrap break-words text-small text-ink-2">{r.note}</span>}
                      {r.kind === "claim_confirm" && (
                        <span className={`block text-small ${r.phone_matches ? "text-success" : "text-warn"}`}>{t("requests.claimHint", { match: r.phone_matches ? "yes" : "no" })}</span>
                      )}
                    </td>
                    <td data-label={t("requests.col.page")} className={td}>{page(r)}</td>
                    <td className={`${td} w-[360px] space-y-3`}>
                      {r.has_phone ? <MessageButton target={{ kind: "help_request", id: r.id }} label={t("common.whatsapp")} strings={strings} /> : <p className="text-small text-ink-3">{t("common.noPhone")}</p>}
                      <RequestActions id={r.id} claim={r.kind === "claim_confirm"} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-h2 text-ink">{t("requests.recent")}</h2>
        {recent.length === 0 ? (
          <p className="text-body text-ink-2">{t("requests.recentEmpty")}</p>
        ) : (
          <div tabIndex={0} role="region" aria-label={t("common.table")} className={`${card} overflow-x-auto`}>
            <table className="stack-table w-full min-w-[800px] border-collapse">
              <thead className="border-b border-line">
                <tr>{(["when", "who", "what", "result", "by"] as const).map((c) => <th key={c} className={th}>{t(`requests.col.${c}`)}</th>)}</tr>
              </thead>
              <tbody>
                {recent.map((r) => (
                  <tr key={r.id} className="border-b border-line last:border-0" data-testid="request-done">
                    <td className={`${td} whitespace-nowrap text-small`}>{adminDate(r.closed_at ?? r.created_at)}</td>
                    <td data-label={t("requests.col.who")} className={`${td} break-words`}>{r.person_name ?? t("common.dash")}</td>
                    <td data-label={t("requests.col.what")} className={td}>{t(`requests.kind.${r.kind}`)}</td>
                    <td data-label={t("requests.col.result")} className={td}>{r.status === "open" ? t("common.dash") : t(`requests.status.${r.status}`)}</td>
                    <td data-label={t("requests.col.by")} className={`${td} break-words text-small`}>{r.closed_by_name ?? t("common.dash")}</td>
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

export default withWords("app/admin/requests/page", RequestsPage);
