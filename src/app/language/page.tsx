import { getTranslations } from "next-intl/server";
import { Toran } from "@/components/aangan/Toran";
import { LanguageChoice } from "./LanguageChoice";

/** Very first open, any route (DESIGN.md §5.0): two big buttons, हिंदी and English. */
export default async function LanguagePage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const t = await getTranslations("language");
  return (
    <main className="pt-safe mx-auto flex min-h-dvh max-w-lg flex-col px-4 pb-10">
      <Toran className="-mx-4 h-10 w-[calc(100%+2rem)]" />
      <div className="my-auto py-8">
        {/* Both languages on purpose: the person hasn't chosen yet. */}
        <h1 className="font-display text-h1 text-ink">
          <span lang="hi" className="block">
            {t("titleHi")}
          </span>
          <span lang="en" className="mt-1 block">
            {t("titleEn")}
          </span>
        </h1>
        <LanguageChoice next={next ?? null} />
        <p className="mt-4 text-small text-ink-3">
          <span lang="hi" className="block">
            {t("laterHi")}
          </span>
          <span lang="en" className="block">
            {t("laterEn")}
          </span>
        </p>
      </div>
    </main>
  );
}
