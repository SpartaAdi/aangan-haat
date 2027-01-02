import { withWords } from "@/i18n/words";
import Link from "next/link";
import { notFound } from "next/navigation";
import { adminTipSave } from "@/app/admin/tip-actions";
import { loadAdminGate } from "@/lib/admin/session";
import { adminT as t } from "@/lib/admin/t";
import { card } from "@/lib/admin/ui";
import { createSupabaseServer } from "@/lib/supabase/server";
import type { AdminTip } from "../page";

const FIELDS = [
  { k: "title_en", max: 80, rows: 0, lang: "en" },
  { k: "body_en", max: 400, rows: 4, lang: "en" },
  { k: "title_hi", max: 80, rows: 0, lang: "hi" },
  { k: "body_hi", max: 400, rows: 4, lang: "hi" },
] as const;

/** Edit one tip's words (English + Hindi). Saving writes audit_log (tip.edited) in SQL. */
async function AdminTipEditPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ e?: string }> }) {
  if ((await loadAdminGate()).gate !== "ok") return null;
  const { slug } = await params;
  const { e } = await searchParams;
  const { data } = await (await createSupabaseServer()).rpc("admin_tips");
  const tip = ((Array.isArray(data) ? data : []) as AdminTip[]).find((x) => x.slug === slug);
  if (!tip) notFound();
  const field = "mt-1 w-full rounded-chip border-[1.5px] border-field bg-surface px-3 py-2 text-body text-ink outline-none focus:border-brand";
  const label = "block text-small font-semibold text-ink";
  return (
    <div className="max-w-2xl space-y-6">
      <header>
        <Link href="/admin/tips" className="text-small font-semibold text-brand underline underline-offset-4">{t("tips.back")}</Link>
        <h1 className="mt-2 font-display text-h1 text-ink">{t("tips.editTitle")}</h1>
        <p className="mt-1 text-body text-ink-2">{t("tips.editIntro")}</p>
      </header>
      {e && <p className="rounded-card bg-danger-tint p-3 text-body font-semibold text-danger" role="alert">{t("tips.failed")}</p>}
      <form action={adminTipSave} className={`${card} space-y-4 p-4`}>
        <input type="hidden" name="slug" value={tip.slug} />
        {FIELDS.map((f) => (
          <div key={f.k}>
            <label className={label} htmlFor={f.k}>{t(`tips.fields.${f.k}`)}</label>
            {f.rows ? (
              <textarea id={f.k} name={f.k} defaultValue={tip[f.k]} maxLength={f.max} rows={f.rows} required lang={f.lang} className={field} />
            ) : (
              <input id={f.k} name={f.k} defaultValue={tip[f.k]} maxLength={f.max} required lang={f.lang} className={`${field} min-h-12`} />
            )}
          </div>
        ))}
        <button type="submit" className="pressable inline-flex min-h-12 items-center rounded-pill bg-brand px-5 text-body font-semibold text-white" data-testid="tip-edit-save">
          {t("tips.save")}
        </button>
      </form>
    </div>
  );
}

export default withWords("app/admin/tips/[slug]/page", AdminTipEditPage);
