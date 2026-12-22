import { getTranslations } from "next-intl/server";
import { setLocale } from "@/i18n/actions";

/** First visit from a shared link: the same slim language bar as the public page, as a plain form (no script of its own). */
export async function LanguageForm() {
  const t = await getTranslations("language");
  return (
    <form className="border-b border-line bg-brand-tint" data-testid="language-bar">
      <div className="mx-auto flex max-w-lg flex-wrap items-center gap-2 px-4 py-2">
        <p className="min-w-0 flex-1 text-small text-ink">
          <span lang="hi">{t("titleHi")}</span>
          <span aria-hidden> · </span>
          <span lang="en">{t("titleEn")}</span>
        </p>
        <button type="submit" lang="hi" formAction={setLocale.bind(null, "hi")} className="pressable min-h-11 rounded-chip bg-brand px-4 text-body font-semibold text-white">
          {t("hindi")}
        </button>
        <button type="submit" lang="en" formAction={setLocale.bind(null, "en")} className="pressable min-h-11 rounded-chip border-[1.5px] border-brand bg-surface px-4 text-body font-semibold text-brand">
          {t("english")}
        </button>
      </div>
    </form>
  );
}
