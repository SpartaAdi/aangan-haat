import { cookies } from "next/headers";
import { getTranslations } from "next-intl/server";
import { setLocale } from "@/i18n/actions";
import { LOCALE_COOKIE } from "@/i18n/config";

/**
 * R3a · "हिंदी में देखें": one quiet line for someone who has never chosen a language on this phone and isn't signed in.
 * It replaces the full-screen language choice that stood before every first address. A plain form: it ships no script
 * and works before any script has loaded. After a tap the same screen comes back in Hindi, and the line is gone.
 */
export async function HindiOffer({ className }: { className?: string }) {
  const store = await cookies();
  if (store.get(LOCALE_COOKIE) || store.getAll().some((c) => c.name.startsWith("sb-"))) return null;
  const t = await getTranslations("language");
  return (
    <form action={setLocale.bind(null, "hi")} className={className}>
      <button type="submit" lang="hi" className="pressable -mx-1 min-h-11 px-1 text-left text-body font-semibold text-brand underline underline-offset-4" data-testid="hindi-offer">
        {t("seeInHindi")}
      </button>
    </form>
  );
}
