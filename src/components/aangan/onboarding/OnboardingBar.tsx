import { ArrowLeft } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { skipOnboarding } from "@/app/onboarding/actions";
import { LangToggle } from "../LangToggle";

/**
 * Onboarding top bar: back (optional) + LangToggle on the left, Skip top-right (DESIGN.md §5.0/5.1).
 * Skip is a real form, so it works before JavaScript loads.
 */
export async function OnboardingBar({ backHref, skip = true }: { backHref?: string; skip?: boolean }) {
  const t = await getTranslations("common");
  return (
    <header className="pt-safe sticky top-0 z-20 bg-bg/90 backdrop-blur-sm">
      <div className="mx-auto flex min-h-14 max-w-lg items-center gap-2 px-4">
        {backHref && (
          <Link href={backHref} aria-label={t("back")} className="pressable -ml-2 grid size-11 place-items-center rounded-pill text-ink">
            <ArrowLeft className="size-6" aria-hidden />
          </Link>
        )}
        <LangToggle />
        {skip && (
          <form action={skipOnboarding} className="ml-auto">
            <button type="submit" className="pressable min-h-11 rounded-pill px-3 text-body font-semibold text-brand">
              {t("skip")}
            </button>
          </form>
        )}
      </div>
    </header>
  );
}
