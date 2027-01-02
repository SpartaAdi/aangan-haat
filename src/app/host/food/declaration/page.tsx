import { withWords } from "@/i18n/words";
import { CheckCircle2 } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { TopBar } from "@/components/aangan/TopBar";
import { Button } from "@/components/ui/button";
import { loadFoodStatus } from "@/lib/food/load";
import { chosenFoodPage } from "@/lib/food/page";
import { DECLARATION_LINES } from "@/lib/food/rules";
import { acceptDeclaration } from "../actions";
import { Back, Problem, card } from "../ui";

export const metadata = { title: "Food Seller Declaration" };
export const dynamic = "force-dynamic";

/**
 * S11a Part B4 · Food Seller Declaration (Host Agreement §7A, wording "food-1", lawyer-pending). One box per line, all
 * required; the database logs the version and time (food_declaration, append-only). A new wording asks again.
 */
async function DeclarationPage({ searchParams }: { searchParams: Promise<{ e?: string }> }) {
  const { supabase, page } = await chosenFoodPage("/host/food/declaration");
  const [t, status, sp, locale] = await Promise.all([getTranslations("food"), loadFoodStatus(supabase, page.id), searchParams, getLocale()]);
  const lines = Array.from({ length: DECLARATION_LINES }, (_, i) => t(`decl${i + 1}` as "decl1"));
  const done = status?.declared_at;
  const date = done ? new Intl.DateTimeFormat(locale === "hi" ? "hi-IN" : "en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" }).format(new Date(done)) : "";
  return (
    <>
      <TopBar main title={t("declTitle")} start={<Back href="/host" />} />
      <main className="step-enter mx-auto max-w-lg space-y-4 px-4 pt-2 pb-12">
        <p className="text-body text-ink-2">{t("declIntro")}</p>
        <Link href="/host/food/fssai?guide=1" prefetch={false} className="pressable inline-flex min-h-11 items-center text-body font-semibold text-brand underline underline-offset-4">
          {t("guideTitle")}
        </Link>
        <Problem text={sp.e === "ticks" ? t("declNeeded") : sp.e ? t("errGeneric") : null} />
        {done ? (
          <section className={card} data-testid="decl-done">
            <p className="flex items-center gap-2 text-body-strong text-success-ink">
              <CheckCircle2 className="size-5 shrink-0" aria-hidden />
              {t("declDone", { date })}
            </p>
            <ol className="mt-3 list-decimal space-y-2 pl-6 text-body text-ink-2">
              {lines.map((l) => (
                <li key={l} className="break-words">{l}</li>
              ))}
            </ol>
          </section>
        ) : (
          <form action={acceptDeclaration} className="space-y-3" data-testid="decl-form">
            <input type="hidden" name="page" value={page.id} />
            <ul className="space-y-2">
              {lines.map((l, i) => (
                <li key={l}>
                  <label className={`${card} pressable flex cursor-pointer items-start gap-3 has-[:checked]:bg-brand-tint`}>
                    <input type="checkbox" name={`l${i + 1}`} required className="mt-1 size-6 shrink-0 accent-brand" data-testid={`decl-${i + 1}`} />
                    <span className={`min-w-0 break-words text-body text-ink ${i === 3 ? "font-semibold" : ""}`}>{l}</span>
                  </label>
                </li>
              ))}
            </ul>
            <Button type="submit" data-testid="decl-accept">{t("declAccept")}</Button>
          </form>
        )}
      </main>
    </>
  );
}

export default withWords("app/host/food/declaration/page", DeclarationPage);
