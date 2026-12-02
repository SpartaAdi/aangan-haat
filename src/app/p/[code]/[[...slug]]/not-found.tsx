import { SearchX } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { TopBar } from "@/components/aangan/TopBar";

/** A code that doesn't exist, or a page that's still a draft. Never says which. */
export default async function PageNotFound() {
  const t = await getTranslations("pub");
  return (
    <>
      <TopBar />
      <main className="step-enter mx-auto max-w-lg space-y-4 px-4 pt-8 pb-12">
        <div aria-hidden className="grid size-16 place-items-center rounded-pill bg-brand-tint text-brand">
          <SearchX className="size-8" />
        </div>
        <h1 className="font-display text-h1 text-ink">{t("notFoundTitle")}</h1>
        <p className="text-body text-ink-2">{t("notFoundBody")}</p>
        <Link href="/" className="pressable inline-flex min-h-11 items-center text-body font-semibold text-brand underline underline-offset-4">
          {t("home")}
        </Link>
      </main>
    </>
  );
}
