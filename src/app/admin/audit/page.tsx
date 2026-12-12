import { createSupabaseServer } from "@/lib/supabase/server";
import { adminDate, adminT as t } from "@/lib/admin/t";
import { loadAdminGate } from "@/lib/admin/session";

type Entry = { id: number; at: string; actor_id: string | null; actor_kind: "admin" | "system" | "user"; action: string; target: string | null; reason: string | null; n: number | null };

const LIMIT = 200;
// Every action the database can write (S3a + S3b). Kept as a list so the filter is a plain menu.
const ACTIONS = [
  "admin.granted", "mfa.enrolled",
  "verification.file_opened", "verification.file_deleted", "verification.approved", "verification.rejected", "verification.expired",
  // S3b
  "import.batch_created", "draft.created", "draft.edited", "draft.deleted", "draft.expired",
  "claim.link_created", "contact.phone_opened", "claim.accepted", "claim.confirm_asked", "claim.rejected", "claim.approved", "claim.refused",
  "request.closed", "grievance.acknowledged", "grievance.replied", "grievance.resolved",
  // S5 (counts in the "n" column, never names or numbers)
  "roster.exported", "roster.parent_confirmed", "roster.parent_left", "roster.purged", "roster.test_backdated",
  // S9 (count only)
  "demand.purged", "idea.published", "idea.unpublished", "idea.edited",
];
const th = "px-3 py-2 text-left text-micro font-semibold uppercase tracking-micro text-ink-3";
const td = "px-3 py-2 align-top text-small text-ink";

/** Audit log viewer: newest first, filter by action. Read-only by construction (no grants). */
export default async function AuditPage({ searchParams }: { searchParams: Promise<{ action?: string }> }) {
  if ((await loadAdminGate()).gate !== "ok") return null;
  const { action } = await searchParams;
  const filter = action && ACTIONS.includes(action) ? action : null;
  const supabase = await createSupabaseServer();
  let q = supabase.from("audit_log").select("id, at, actor_id, actor_kind, action, target, reason, n").order("at", { ascending: false }).order("id", { ascending: false }).limit(LIMIT);
  if (filter) q = q.eq("action", filter);
  const { data } = await q;
  const rows = (data ?? []) as Entry[];

  // Show admins by name (admins only; the log itself stores ids).
  const actorIds = [...new Set(rows.map((r) => r.actor_id).filter((x): x is string => !!x))];
  const names = new Map<string, string>();
  if (actorIds.length) {
    const { data: people } = await supabase.rpc("admin_names", { p_ids: actorIds });
    for (const p of (people ?? []) as { id: string; full_name: string | null }[]) names.set(p.id, p.full_name ?? p.id.slice(0, 8));
  }

  return (
    <section className="space-y-4">
      <h1 className="font-display text-h1 text-ink">{t("audit.title")}</h1>
      <p className="text-small text-ink-3">{t("audit.hint")}</p>
      <form method="get" className="flex flex-wrap items-end gap-3">
        <label className="space-y-1">
          <span className="block text-small font-semibold text-ink">{t("audit.filter")}</span>
          <select name="action" defaultValue={filter ?? ""} className="min-h-11 rounded-chip border-[1.5px] border-ink-3/40 bg-surface px-3 text-body">
            <option value="">{t("audit.all")}</option>
            {ACTIONS.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className="pressable min-h-11 rounded-card border-[1.5px] border-brand bg-surface px-4 font-semibold text-brand">
          {t("audit.apply")}
        </button>
      </form>
      {rows.length === 0 ? (
        <p className="rounded-card bg-surface p-6 text-body text-ink-2 shadow-card">{t("audit.empty")}</p>
      ) : (
        <div tabIndex={0} role="region" aria-label={t("common.table")} className="overflow-x-auto rounded-card bg-surface shadow-card">
          <table className="stack-table w-full min-w-[860px] border-collapse" data-testid="audit-table">
            <thead className="border-b border-line">
              <tr>
                <th className={th}>{t("audit.col.at")}</th>
                <th className={th}>{t("audit.col.who")}</th>
                <th className={th}>{t("audit.col.action")}</th>
                <th className={th}>{t("audit.col.target")}</th>
                <th className={th}>{t("audit.col.reason")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-b border-line last:border-0">
                  <td className={`${td} whitespace-nowrap`}>{adminDate(r.at)}</td>
                  <td data-label={t("audit.col.who")} className={`${td} break-words`}>{r.actor_id ? (names.get(r.actor_id) ?? r.actor_id.slice(0, 8)) : t("audit.system")}{r.actor_kind === "user" && <span className="block text-micro text-ink-3">{t("audit.host")}</span>}</td>
                  <td data-label={t("audit.col.action")} className={`${td} font-semibold`}>{r.action}</td>
                  <td data-label={t("audit.col.target")} className={`${td} break-all font-mono text-micro`}>{r.target ?? "—"}</td>
                  <td data-label={t("audit.col.reason")} className={td}>{[r.reason, r.n !== null ? `n = ${r.n}` : null].filter(Boolean).join(" · ") || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {rows.length === LIMIT && <p className="text-small text-ink-3">{t("audit.more", { count: LIMIT })}</p>}
    </section>
  );
}
