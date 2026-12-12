import Link from "next/link";
import { adminIdeaStatus } from "@/app/admin/idea-actions";
import { loadAdminGate } from "@/lib/admin/session";
import { adminT as t } from "@/lib/admin/t";
import { adminDay, card, td, th } from "@/lib/admin/ui";
import { createSupabaseServer } from "@/lib/supabase/server";

type Row = { slug: string; kind: "idea" | "kit"; title: string; status: "draft" | "published"; updated_at: string; published_at: string | null };

/**
 * /admin/ideas (S9 Part B): the ideas library and kits. Everything starts as a draft; residents see an item only after
 * it is published here. Publish / unpublish / edit write audit_log in the database.
 */
export default async function AdminIdeasPage({ searchParams }: { searchParams: Promise<{ ok?: string; e?: string }> }) {
  if ((await loadAdminGate()).gate !== "ok") return null;
  const { ok, e } = await searchParams;
  const { data } = await (await createSupabaseServer()).rpc("admin_ideas");
  const rows = (Array.isArray(data) ? data : []) as Row[];
  const btn = "pressable inline-flex min-h-11 items-center rounded-pill border-[1.5px] border-brand px-3 text-small font-semibold text-brand";
  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-display text-h1 text-ink">{t("ideas.title")}</h1>
        <p className="mt-1 max-w-2xl text-body text-ink-2">{t("ideas.intro")}</p>
      </header>
      {ok && <p className="rounded-card bg-success/10 p-3 text-body font-semibold text-success-ink" role="status" data-testid="ideas-ok">{t(`ideas.ok.${ok === "published" || ok === "unpublished" ? ok : "saved"}`)}</p>}
      {e && <p className="rounded-card bg-danger/10 p-3 text-body font-semibold text-danger" role="alert">{t("ideas.failed")}</p>}
      <section className={`${card} overflow-x-auto`}>
        <table className="w-full" data-testid="admin-ideas">
          <thead>
            <tr>
              <th className={th}>{t("ideas.item")}</th>
              <th className={th}>{t("ideas.kind")}</th>
              <th className={th}>{t("ideas.status")}</th>
              <th className={th}>{t("ideas.updated")}</th>
              <th className={th}><span className="sr-only">{t("ideas.actions")}</span></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.slug} className="border-t border-line" data-testid={`admin-idea-${r.slug}`}>
                <td className={`${td} break-words`}>
                  <Link href={`/ideas/${r.slug}`} className="font-semibold text-brand underline underline-offset-4">{r.title}</Link>
                </td>
                <td className={td}>{t(`ideas.kinds.${r.kind}`)}</td>
                <td className={td} data-testid="admin-idea-status">{t(`ideas.statuses.${r.status}`)}</td>
                <td className={td}>{adminDay(r.updated_at)}</td>
                <td className={`${td} whitespace-nowrap`}>
                  <div className="flex flex-wrap gap-2">
                    <form action={adminIdeaStatus}>
                      <input type="hidden" name="slug" value={r.slug} />
                      <input type="hidden" name="publish" value={r.status === "draft" ? "1" : "0"} />
                      <button type="submit" className={btn} data-testid="admin-idea-toggle">
                        {r.status === "draft" ? t("ideas.publish") : t("ideas.unpublish")}
                      </button>
                    </form>
                    <Link href={`/admin/ideas/${r.slug}`} className={btn} data-testid="admin-idea-edit">{t("ideas.edit")}</Link>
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
