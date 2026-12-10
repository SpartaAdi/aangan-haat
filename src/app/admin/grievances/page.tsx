import { loadAdminGate } from "@/lib/admin/session";
import { adminDate, adminT as t } from "@/lib/admin/t";
import { card, messageStrings, requestNow, span, td, th } from "@/lib/admin/ui";
import { createSupabaseServer } from "@/lib/supabase/server";
import { MessageButton } from "../MessageButton";
import { GrievanceActions } from "./GrievanceActions";

type G = {
  id: string;
  ref: number;
  category: "listing" | "payment" | "safety" | "privacy" | "app" | "other" | null;
  body: string;
  status: "open" | "acknowledged" | "resolved";
  created_at: string;
  ack_due_at: string;
  resolve_due_at: string;
  acknowledged_at: string | null;
  resolved_at: string | null;
  reply_note: string | null;
  person_name: string | null;
  has_phone: boolean;
  handled_by_name: string | null;
};

const ref = (n: number) => `G-${String(n).padStart(4, "0")}`;

/** /admin/grievances (S3b): acknowledge in 24 h, resolve in 15 days. Overdue in red. */
export default async function GrievancesPage() {
  if ((await loadAdminGate()).gate !== "ok") return null;
  const { data } = await (await createSupabaseServer()).rpc("admin_grievance_list");
  const rows = (data ?? []) as G[];
  const now = requestNow();
  const strings = messageStrings();

  const timer = (g: G) => {
    if (g.status === "resolved") return <span className="text-success">{t("grievances.resolvedAt", { time: adminDate(g.resolved_at ?? g.created_at) })}</span>;
    const due = g.status === "open" ? g.ack_due_at : g.resolve_due_at;
    const left = Date.parse(due) - now;
    const late = left < 0;
    const when = late ? t("grievances.late", { time: span(left) }) : t("grievances.left", { time: span(left) });
    const text = g.status === "open" ? t("grievances.ackBy", { time: adminDate(due), left: when }) : t("grievances.resolveBy", { time: adminDate(due), left: when });
    return <span className={late ? "font-semibold text-danger" : "text-ink-2"} data-testid={late ? "timer-late" : "timer"}>{text}</span>;
  };

  return (
    <section className="space-y-4">
      <h1 className="font-display text-h1 text-ink">{t("grievances.title")}</h1>
      <p className="text-small text-ink-3">{t("grievances.intro")}</p>
      {rows.length === 0 ? (
        <p className={`${card} p-6 text-body text-ink-2`}>{t("grievances.empty")}</p>
      ) : (
        <div tabIndex={0} role="region" aria-label={t("common.table")} className={`${card} overflow-x-auto`}>
          <table className="stack-table w-full min-w-[1000px] border-collapse">
            <thead className="border-b border-line">
              <tr>{(["ref", "who", "complaint", "timer", "actions"] as const).map((c) => <th key={c} className={th}>{t(`grievances.col.${c}`)}</th>)}</tr>
            </thead>
            <tbody>
              {rows.map((g) => (
                <tr key={g.id} className="border-b border-line last:border-0" data-testid="grievance-row">
                  <td className={`${td} whitespace-nowrap`}>
                    <span className="block font-display text-h2">{ref(g.ref)}</span>
                    <span className="block text-small text-ink-3">{adminDate(g.created_at)}</span>
                  </td>
                  <td data-label={t("grievances.col.who")} className={`${td} break-words`}>{g.person_name ?? t("common.dash")}</td>
                  <td data-label={t("grievances.col.complaint")} className={td}>
                    <span className="block text-small font-semibold text-ink-2">{t(`grievances.category.${g.category ?? "none"}`)} · {t(`grievances.status.${g.status}`)}</span>
                    <span className="block whitespace-pre-wrap break-words">{g.body}</span>
                    {g.status === "resolved" && g.reply_note && <span className="mt-1 block whitespace-pre-wrap break-words text-small text-ink-2">{g.reply_note}</span>}
                  </td>
                  <td data-label={t("grievances.col.timer")} className={`${td} w-[220px] text-small`}>{timer(g)}</td>
                  <td className={`${td} w-[360px] space-y-3`}>
                    {g.status !== "resolved" && <GrievanceActions id={g.id} status={g.status} reply={g.reply_note ?? ""} />}
                    {g.has_phone ? <MessageButton target={{ kind: "grievance", id: g.id }} label={t("common.whatsapp")} strings={strings} variant="secondary" /> : <p className="text-small text-ink-3">{t("common.noPhone")}</p>}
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
