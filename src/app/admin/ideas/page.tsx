import { withWords } from "@/i18n/words";
import Link from "next/link";
import { adminIdeaCreate, adminIdeaStatus } from "@/app/admin/idea-actions";
import en from "@messages/en.json";
import { loadAdminGate } from "@/lib/admin/session";
import { adminST as ts, adminT as t } from "@/lib/admin/t";
import { adminDay, card, td, th } from "@/lib/admin/ui";
import { IDEA_CHOICES } from "@/lib/ideas/admin";
import { createSupabaseServer } from "@/lib/supabase/server";

type Row = { slug: string; kind: "idea" | "kit"; title: string; status: "draft" | "published"; updated_at: string; published_at: string | null };
const CATEGORY = en.hostCategories as Record<string, string>;
const OK = ["published", "unpublished", "saved"] as const;

/**
 * /admin/ideas (S9 Part B): the ideas library and kits. Everything starts as a draft; residents see an item only after
 * it is published here. Publish / unpublish / edit write audit_log in the database. S13g2: "New idea or kit" (type and
 * category in one menu, so a kit can only be an event) opens the editor; an unfinished item can't be published.
 */
async function AdminIdeasPage({ searchParams }: { searchParams: Promise<{ ok?: string; e?: string }> }) {
  if ((await loadAdminGate()).gate !== "ok") return null;
  const { ok, e } = await searchParams;
  const { data } = await (await createSupabaseServer()).rpc("admin_ideas");
  const rows = (Array.isArray(data) ? data : []) as Row[];
  const field = "mt-1 min-h-12 w-full rounded-chip border-[1.5px] border-field bg-surface px-3 text-body text-ink outline-none focus:border-brand";
  const btn = "pressable inline-flex min-h-11 items-center rounded-pill border-[1.5px] border-line px-3 text-small font-semibold text-ink";
  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-display text-h1 text-ink">{t("ideas.title")}</h1>
        <p className="mt-1 max-w-2xl text-body text-ink-2">{t("ideas.intro")}</p>
      </header>
      {ok && <p className="rounded-card bg-success-tint p-3 text-body font-semibold text-success-ink" role="status" data-testid="ideas-ok">{ok === "deleted" ? ts("ideas.deleted") : t(`ideas.ok.${OK.find((x) => x === ok) ?? "saved"}`)}</p>}
      {e && <p className="rounded-card bg-danger-tint p-3 text-body font-semibold text-danger" role="alert" data-testid="ideas-failed">{e === "create" ? ts("ideas.createFailed") : t("ideas.failed")}</p>}
      <details className={`${card} max-w-2xl p-4`} open={e === "create"} data-testid="idea-new">
        <summary className="flex min-h-11 cursor-pointer items-center text-body font-semibold text-brand">{ts("ideas.new")}</summary>
        <form action={adminIdeaCreate} className="mt-3 space-y-4">
          <div>
            <label className="block text-small font-semibold text-ink" htmlFor="new-choice">{ts("ideas.what")}</label>
            <select id="new-choice" name="choice" required defaultValue="" className={field} data-testid="idea-new-choice">
              <option value="" disabled>{ts("ideas.pick")}</option>
              {IDEA_CHOICES.map((c) => (
                <optgroup key={`${c.kind}:${c.type}`} label={`${ts(`ideas.groups.${c.kind}`)} · ${ts(`ideas.types.${c.type}`)}`}>
                  {c.categories.map((k) => (
                    <option key={k} value={`${c.kind}:${c.type}:${k}`}>{CATEGORY[k] ?? ts("ideas.other")}</option>
                  ))}
                </optgroup>
              ))}
            </select>
            <p className="mt-1 text-small text-ink-3">{ts("ideas.whatHint")}</p>
          </div>
          <div>
            <label className="block text-small font-semibold text-ink" htmlFor="new-title">{ts("ideas.title")}</label>
            <input id="new-title" name="title" required minLength={3} maxLength={80} autoComplete="off" className={field} data-testid="idea-new-title" />
            <p className="mt-1 text-small text-ink-3">{ts("ideas.titleHint")}</p>
          </div>
          <button type="submit" className="pressable inline-flex min-h-12 items-center rounded-pill bg-brand px-5 text-body font-semibold text-white" data-testid="idea-new-create">
            {ts("ideas.create")}
          </button>
        </form>
      </details>
      {/* relative: holds the hidden "Actions" heading, which otherwise makes the whole page wider at 320 px. */}
      <section className={`${card} relative overflow-x-auto`}>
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
                <td className={td}>
                  <Link href={`/ideas/${r.slug}`} className="inline-block min-w-32 [overflow-wrap:anywhere] font-semibold text-brand underline underline-offset-4">{r.title}</Link>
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

export default withWords("app/admin/ideas/page", AdminIdeasPage);
