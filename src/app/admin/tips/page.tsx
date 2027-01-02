import { withWords } from "@/i18n/words";
import Link from "next/link";
import { adminTipStatus } from "@/app/admin/tip-actions";
import { loadAdminGate } from "@/lib/admin/session";
import { adminT as t } from "@/lib/admin/t";
import { adminDay, card, td, th } from "@/lib/admin/ui";
import { createSupabaseServer } from "@/lib/supabase/server";

export type AdminTip = { slug: string; title_en: string; body_en: string; title_hi: string; body_hi: string; status: "draft" | "published"; updated_at: string };

/** /admin/tips (S13a): growth tips for hosts. Drafts until published here; every change writes audit_log in SQL. */
async function AdminTipsPage({ searchParams }: { searchParams: Promise<{ ok?: string; e?: string }> }) {
  if ((await loadAdminGate()).gate !== "ok") return null;
  const { ok, e } = await searchParams;
  const { data } = await (await createSupabaseServer()).rpc("admin_tips");
  const rows = (Array.isArray(data) ? data : []) as AdminTip[];
  const btn = "pressable inline-flex min-h-11 items-center rounded-pill border-[1.5px] border-line px-3 text-small font-semibold text-ink";
  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-display text-h1 text-ink">{t("tips.title")}</h1>
        <p className="mt-1 max-w-2xl text-body text-ink-2">{t("tips.intro")}</p>
      </header>
      {ok && <p className="rounded-card bg-success-tint p-3 text-body font-semibold text-success-ink" role="status" data-testid="tips-ok">{t(`tips.ok.${ok === "published" || ok === "unpublished" ? ok : "saved"}`)}</p>}
      {e && <p className="rounded-card bg-danger-tint p-3 text-body font-semibold text-danger" role="alert">{t("tips.failed")}</p>}
      <section className={`${card} overflow-x-auto`}>
        <table className="w-full" data-testid="admin-tips">
          <thead>
            <tr>
              <th className={th}>{t("tips.tip")}</th>
              <th className={th}>{t("tips.status")}</th>
              <th className={th}>{t("tips.updated")}</th>
              <th className={th}><span className="sr-only">{t("tips.actions")}</span></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.slug} className="border-t border-line" data-testid={`admin-tip-${r.slug}`}>
                <td className={`${td} break-words`}>
                  <span className="block font-semibold text-ink">{r.title_en}</span>
                  <span className="block text-small text-ink-2" lang="hi">{r.title_hi}</span>
                </td>
                <td className={td} data-testid="admin-tip-status">{t(`tips.statuses.${r.status}`)}</td>
                <td className={td}>{adminDay(r.updated_at)}</td>
                <td className={`${td} whitespace-nowrap`}>
                  <div className="flex flex-wrap gap-2">
                    <form action={adminTipStatus}>
                      <input type="hidden" name="slug" value={r.slug} />
                      <input type="hidden" name="publish" value={r.status === "draft" ? "1" : "0"} />
                      <button type="submit" className={btn} data-testid="admin-tip-toggle">
                        {r.status === "draft" ? t("tips.publish") : t("tips.unpublish")}
                      </button>
                    </form>
                    <Link href={`/admin/tips/${r.slug}`} className={btn} data-testid="admin-tip-edit">{t("tips.edit")}</Link>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}

export default withWords("app/admin/tips/page", AdminTipsPage);
