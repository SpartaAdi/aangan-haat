import { withWords } from "@/i18n/words";
import { loadAdminGate } from "@/lib/admin/session";
import { adminST as ts, adminT as t } from "@/lib/admin/t";
import { card } from "@/lib/admin/ui";
import { indiaToday } from "@/lib/attendance/rules";
import { GUIDE_FACTS, GUIDE_MAX, GUIDE_STEPS, loadGuide, type GuideKey } from "@/lib/food/guide";
import { createSupabaseServer } from "@/lib/supabase/server";
import en from "@messages/en.json";
import hi from "@messages/hi.json";
import { GuideForm } from "./GuideForm";

/**
 * /admin/guide (S13g2 Part C): the FSSAI guide hosts read, English and Hindi side by side. Every save is a new version;
 * old ones are kept, because sellers tick "I have read the FSSAI guide in Aangan Haat". Not here on purpose: the FoSCoS
 * link, the 14-digit rule and the Food Seller Declaration.
 */
async function AdminGuidePage() {
  if ((await loadAdminGate()).gate !== "ok") return null;
  const { guide, failed } = await loadGuide(await createSupabaseServer());
  const now = { en: guide?.words.en ?? en.food, hi: guide?.words.hi ?? hi.food };
  const field = "mt-1 w-full rounded-chip border-[1.5px] border-field bg-surface px-3 py-2 text-body text-ink outline-none focus:border-brand";
  const label = "block text-small font-semibold text-ink";
  const pair = (k: GuideKey, name: string) => (
    <div key={k} className="grid gap-3 md:grid-cols-2">
      {(["en", "hi"] as const).map((l) => (
        <div key={l}>
          <label className={label} htmlFor={`${l}.${k}`}>{name} · {ts(`guide.lang.${l}`)}</label>
          <textarea id={`${l}.${k}`} name={`${l}.${k}`} defaultValue={now[l][k]} maxLength={GUIDE_MAX} rows={3} required lang={l} className={field} />
        </div>
      ))}
    </div>
  );
  return (
    <div className="space-y-6">
      <header className="max-w-2xl">
        <h1 className="font-display text-h1 text-ink">{ts("guide.title")}</h1>
        <p className="mt-1 text-body text-ink-2">{ts("guide.intro")}</p>
        <p className="mt-1 text-body text-ink-2" data-testid="guide-hint">{ts("guide.hint")}</p>
      </header>
      {failed ? (
        <p role="alert" className="text-body font-semibold text-danger">{t("common.failed")}</p>
      ) : (
        <GuideForm save={ts("guide.save")} saving={ts("guide.saving")} failed={t("common.failed")}>
          {!guide && <p className="text-body text-ink-2" data-testid="guide-builtin">{ts("guide.builtIn")}</p>}
          <section className={`${card} space-y-4 p-4`}>
            <h2 className="font-display text-h2 text-ink">{ts("guide.steps")}</h2>
            {GUIDE_STEPS.map((k, i) => pair(k, ts("guide.step", { n: i + 1 })))}
          </section>
          <section className={`${card} space-y-4 p-4`}>
            <h2 className="font-display text-h2 text-ink">{ts("guide.facts")}</h2>
            {GUIDE_FACTS.map((k, i) => pair(k, ts("guide.fact", { n: i + 1 })))}
          </section>
          <section className={`${card} p-4`}>
            <label className={label} htmlFor="checked_on">{ts("guide.checkedOn")}</label>
            <input id="checked_on" name="checked_on" type="date" required min="2026-01-01" max={indiaToday()} defaultValue={guide?.checkedOn ?? ""} className={`${field} min-h-12 max-w-56 appearance-none`} data-testid="guide-date" />
            <p className="mt-1 text-small text-ink-2">{ts("guide.checkedHint")}</p>
          </section>
        </GuideForm>
      )}
    </div>
  );
}

export default withWords("app/admin/guide/page", AdminGuidePage);
