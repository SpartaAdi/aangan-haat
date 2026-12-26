import { ArrowLeft } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { LangToggle } from "../LangToggle";

/**
 * Onboarding top bar: back (optional), then Skip and the language button, which stands where it stands everywhere.
 * Skip is a plain link to Home, so it works before JavaScript loads.
 */
export async function OnboardingBar({ backHref, skip = true }: { backHref?: string; skip?: boolean }) {
  const t = await getTranslations("common");
  return (
    <header className="pt-safe sticky top-0 z-20 bg-bg">
      <div className="mx-auto flex min-h-14 max-w-lg items-center gap-1.5 pr-2 pl-4">
        {backHref && (
          <Link href={backHref} aria-label={t("back")} className="pressable -ml-2 grid size-11 place-items-center rounded-pill text-ink">
            <ArrowLeft className="size-6" aria-hidden />
          </Link>
        )}
        <div className="ml-auto flex shrink-0 items-center gap-0.5">
          {skip && (
            <Link href="/" className="pressable inline-flex min-h-11 items-center rounded-pill px-3 text-body font-semibold text-brand">
              {t("skip")}
            </Link>
          )}
          <LangToggle />
        </div>
      </div>
    </header>
  );
}
