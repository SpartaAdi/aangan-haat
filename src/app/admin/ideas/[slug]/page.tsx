import Link from "next/link";
import { notFound } from "next/navigation";
import { adminIdeaSave } from "@/app/admin/idea-actions";
import { loadAdminGate } from "@/lib/admin/session";
import { adminT as t } from "@/lib/admin/t";
import { card } from "@/lib/admin/ui";
import { loadIdea } from "@/lib/ideas/load";

const IDEA_FIELDS = ["what", "need", "start"] as const;
const KIT_FIELDS = ["prepare", "timeline", "run", "group", "safety"] as const;
const TEXT = new Set(["what", "group"]);

/** Edit one idea or kit: plain text, one line per list item. The permissions card is not editable (Terms quotes). */
export default async function AdminIdeaEditPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ e?: string }> }) {
  if ((await loadAdminGate()).gate !== "ok") return null;
  const { slug } = await params;
  const { e } = await searchParams;
  const idea = await loadIdea(slug);
  if (!idea) notFound();
  const body = idea.body ?? {};
  const field = "mt-1 w-full rounded-chip border-[1.5px] border-ink-3/30 bg-surface px-3 py-2 text-body text-ink outline-none focus:border-brand";
  const label = "block text-small font-semibold text-ink";
  return (
    <div className="max-w-2xl space-y-6">
      <header>
        <Link href="/admin/ideas" className="text-small font-semibold text-brand underline underline-offset-4">{t("ideas.back")}</Link>
        <h1 className="mt-2 font-display text-h1 text-ink">{t("ideas.editTitle")}</h1>
        <p className="mt-1 text-body text-ink-2">{t("ideas.editIntro")}</p>
      </header>
      {e && <p className="rounded-card bg-danger/10 p-3 text-body font-semibold text-danger" role="alert">{t("ideas.failed")}</p>}
      <form action={adminIdeaSave} className={`${card} space-y-4 p-4`}>
        <input type="hidden" name="slug" value={idea.slug} />
        <div>
          <label className={label} htmlFor="title">{t("ideas.fields.title")}</label>
          <input id="title" name="title" defaultValue={idea.title} maxLength={80} required className={`${field} min-h-12`} data-testid="idea-edit-title" />
        </div>
        <div>
          <label className={label} htmlFor="summary">{t("ideas.fields.summary")}</label>
          <textarea id="summary" name="summary" defaultValue={idea.summary} maxLength={200} rows={2} required className={field} />
        </div>
        {(idea.kind === "kit" ? KIT_FIELDS : IDEA_FIELDS).map((k) => (
          <div key={k}>
            <label className={label} htmlFor={k}>{t(`ideas.fields.${k}`)}</label>
            {TEXT.has(k) ? (
              <textarea id={k} name={k} defaultValue={(body[k as "what" | "group"] as string | undefined) ?? ""} maxLength={400} rows={2} className={field} />
            ) : (
              <>
                <textarea id={k} name={k} defaultValue={((body[k as "need"] as string[] | undefined) ?? []).join("\n")} rows={5} className={field} />
                <p className="mt-1 text-small text-ink-3">{t("ideas.oneLine")}</p>
              </>
            )}
          </div>
        ))}
        <button type="submit" className="pressable inline-flex min-h-12 items-center rounded-pill bg-brand px-5 text-body font-semibold text-white" data-testid="idea-edit-save">
          {t("ideas.save")}
        </button>
      </form>
    </div>
  );
}
