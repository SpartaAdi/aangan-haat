import { withWords } from "@/i18n/words";
import { DateField } from "@/components/aangan/DateField";
import { getLocale, getTranslations } from "next-intl/server";
import { SafeForm } from "@/components/aangan/KeepForm";
import { TopBar } from "@/components/aangan/TopBar";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/i18n/config";
import { dayMonth } from "@/lib/attendance/format";
import { addDays, indiaToday } from "@/lib/attendance/rules";
import { loadCatalogMine } from "@/lib/catalog/load";
import { chosenCatalogPage } from "@/lib/catalog/page";
import { Back, Problem, label } from "../../food/ui";
import { setAway } from "../actions";

export const metadata = { title: "Away" };
export const dynamic = "force-dynamic";

/**
 * S11b Part 3 · Away until a date: the page shows "Away until 2 Jan" and the request button is off. It ends by itself
 * after that date (read-time check, no job). Food and class pages don't have it.
 */
async function AwayPage({ searchParams }: { searchParams: Promise<{ e?: string }> }) {
  const { supabase, page } = await chosenCatalogPage("/host/catalog/away");
  const [t, tf, locale, mine, sp] = await Promise.all([getTranslations("catalog"), getTranslations("food"), getLocale() as Promise<Locale>, loadCatalogMine(supabase, page.id), searchParams]);
  const today = indiaToday();
  return (
    <>
      <TopBar main title={t("awayTitle")} start={<Back href="/host/catalog" />} />
      <main className="step-enter mx-auto max-w-lg space-y-4 px-4 pt-2 pb-12">
        <p className="text-body text-ink-2">{t("awayIntro")}</p>
        <Problem text={sp.e ? t("errAway") : null} />
        {mine.away_until && (
          <p className="rounded-card bg-brand-tint p-3 text-body font-semibold text-ink" data-testid="away-now">
            {t("awayOn", { date: dayMonth(mine.away_until, locale as Locale) })}
          </p>
        )}
        <SafeForm action={setAway} failed={tf("dropErr.save")} className="space-y-3">
          <input type="hidden" name="page" value={page.id} />
          <DateField id="until" name="until" label={t("awayUntil")} labelClassName={label} min={today} max={addDays(today, 90)} defaultValue={mine.away_until ?? addDays(today, 1)} required data-testid="away-date" />
          <Button type="submit" data-testid="away-save">{t("awaySave")}</Button>
        </SafeForm>
        {mine.away_until && (
          <form action={setAway}>
            <input type="hidden" name="page" value={page.id} />
            <input type="hidden" name="off" value="1" />
            <Button type="submit" variant="secondary" className="w-full" data-testid="away-off">
              {t("awayBack")}
            </Button>
          </form>
        )}
      </main>
    </>
  );
}

export default withWords("app/host/catalog/away/page", AwayPage);
