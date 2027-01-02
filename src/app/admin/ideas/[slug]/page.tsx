import { withWords } from "@/i18n/words";
import Link from "next/link";
import { notFound } from "next/navigation";
import { adminIdeaDelete, adminIdeaSave } from "@/app/admin/idea-actions";
import en from "@messages/en.json";
import { loadAdminGate } from "@/lib/admin/session";
import { adminST as ts, adminT as t } from "@/lib/admin/t";
import { card } from "@/lib/admin/ui";
import { IDEA_FIELDS, KIT_FIELDS, NEEDED, neededFields } from "@/lib/ideas/admin";
import { loadIdea } from "@/lib/ideas/load";

const TEXT = new Set(["what", "group"]);
const CATEGORY = en.hostCategories as Record<string, string>;

/**
 * Edit one idea or kit: plain text, one line per list item. The permissions card is not editable (Terms quotes), nor are
 * type and category (S13g2: delete the draft and start again). A draft saves half-written; a published one can't lose a
 * line it needs. Delete works on drafts only.
 */
async function AdminIdeaEditPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ e?: string; ok?: string; m?: string }> }) {
  if ((await loadAdminGate()).gate !== "ok") return null;
  const { slug } = await params;
  const { e, ok, m } = await searchParams;
  const idea = await loadIdea(slug);
  if (!idea) notFound();
  const body = idea.body ?? {};
  const draft = idea.status === "draft";
  const needed: readonly string[] = NEEDED[idea.kind];
  const missing = neededFields(m).map((k) => t(`ideas.fields.${k}`)).join(", ");
  const name = (k: "title" | "summary" | (typeof IDEA_FIELDS)[number] | (typeof KIT_FIELDS)[number]) => (
    <>
      {t(`ideas.fields.${k}`)}
      {draft && needed.includes(k) && <span className="font-normal text-ink-3"> · {ts("ideas.toPublish")}</span>}
    </>
  );
  const field = "mt-1 w-full rounded-chip border-[1.5px] border-field bg-surface px-3 py-2 text-body text-ink outline-none focus:border-brand";
  const label = "block text-small font-semibold text-ink";
  return (
    <div className="max-w-2xl space-y-6">
      <header>
        <Link href="/admin/ideas" className="text-small font-semibold text-brand underline underline-offset-4">{t("ideas.back")}</Link>
        <h1 className="mt-2 font-display text-h1 text-ink">{t("ideas.editTitle")}</h1>
        <p className="mt-1 text-body font-semibold text-ink" data-testid="idea-edit-kind">
          {ts(`ideas.groups.${idea.kind}`)} · {ts(`ideas.types.${idea.type}`)} · {CATEGORY[idea.category] ?? ts("ideas.other")}
        </p>
        <p className="mt-1 text-body text-ink-2">{t("ideas.editIntro")}</p>
        {draft && <p className="mt-1 text-body text-ink-2" data-testid="idea-own-words">{ts("ideas.ownWords")}</p>}
      </header>
      {ok === "created" && <p className="rounded-card bg-success-tint p-3 text-body font-semibold text-success-ink" role="status" data-testid="idea-created">{ts("ideas.created")}</p>}
      {missing && <p className="rounded-card bg-danger-tint p-3 text-body font-semibold text-danger" role="alert" data-testid="idea-missing">{draft ? ts("ideas.missing", { list: missing }) : ts("ideas.missingSave", { list: missing })}</p>}
      {e && <p className="rounded-card bg-danger-tint p-3 text-body font-semibold text-danger" role="alert">{t("ideas.failed")}</p>}
      <form action={adminIdeaSave} className={`${card} space-y-4 p-4`}>
        <input type="hidden" name="slug" value={idea.slug} />
        <div>
          <label className={label} htmlFor="title">{name("title")}</label>
          <input id="title" name="title" defaultValue={idea.title} minLength={3} maxLength={80} required className={`${field} min-h-12`} data-testid="idea-edit-title" />
        </div>
        <div>
          <label className={label} htmlFor="summary">{name("summary")}</label>
          <textarea id="summary" name="summary" defaultValue={idea.summary} minLength={3} maxLength={200} rows={2} required={!draft} className={field} />
        </div>
        {(idea.kind === "kit" ? KIT_FIELDS : IDEA_FIELDS).map((k) => (
          <div key={k}>
            <label className={label} htmlFor={k}>{name(k)}</label>
            {TEXT.has(k) ? (
              <textarea id={k} name={k} defaultValue={(body[k as "what" | "group"] as string | undefined) ?? ""} maxLength={400} rows={2} required={!draft && needed.includes(k)} className={field} />
            ) : (
              <>
                <textarea id={k} name={k} defaultValue={((body[k as "need"] as string[] | undefined) ?? []).join("\n")} rows={5} required={!draft && needed.includes(k)} className={field} />
                <p className="mt-1 text-small text-ink-3">{t("ideas.oneLine")}</p>
              </>
            )}
          </div>
        ))}
        <button type="submit" className="pressable inline-flex min-h-12 items-center rounded-pill bg-brand px-5 text-body font-semibold text-white" data-testid="idea-edit-save">
          {t("ideas.save")}
        </button>
      </form>
      {draft ? (
        <details className={`${card} p-4`} data-testid="idea-delete">
          <summary className="flex min-h-11 cursor-pointer items-center text-body font-semibold text-danger">{ts("ideas.deleteOpen")}</summary>
          <form action={adminIdeaDelete} className="mt-2 flex flex-wrap items-center gap-3">
            <input type="hidden" name="slug" value={idea.slug} />
            <p className="text-body text-ink-2">{ts("ideas.deleteSure")}</p>
            <button type="submit" className="pressable inline-flex min-h-11 items-center rounded-pill border-[1.5px] border-danger px-4 text-body font-semibold text-danger" data-testid="idea-delete-yes">
              {ts("ideas.delete")}
            </button>
          </form>
        </details>
      ) : (
        <p className="text-small text-ink-3" data-testid="idea-unpublish-first">{ts("ideas.unpublishFirst")}</p>
      )}
    </div>
  );
}

export default withWords("app/admin/ideas/[slug]/page", AdminIdeaEditPage);
