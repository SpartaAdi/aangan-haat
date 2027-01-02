import { withWords } from "@/i18n/words";
import { DateField } from "@/components/aangan/DateField";
import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { KeepForm } from "@/components/aangan/KeepForm";
import { TopBar } from "@/components/aangan/TopBar";
import { Button } from "@/components/ui/button";
import { addDays, indiaToday } from "@/lib/attendance/rules";
import { loadCatalogMine } from "@/lib/catalog/load";
import { chosenCatalogPage } from "@/lib/catalog/page";
import { rupees } from "@/lib/food/rules";
import { TOWERS } from "@/lib/society";
import { Back, card, input, label } from "../../../food/ui";
import { addCatalogJob } from "../../actions";

export const metadata = { title: "Log" };
export const dynamic = "force-dynamic";

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * S11b Part 5 · log a job / order she got on WhatsApp (≤ 3 taps: Log → fill → Save): first name + tower (typed, not
 * linked to an account), flat optional and seen only by her, quantities, date, note. Made: stock goes down here.
 */
async function NewJobPage({ searchParams }: { searchParams: Promise<{ d?: string }> }) {
  const { supabase, page, kind } = await chosenCatalogPage("/host/catalog/jobs/new");
  const [t, tf, mine, sp] = await Promise.all([getTranslations("catalog"), getTranslations("food"), loadCatalogMine(supabase, page.id), searchParams]);
  if (!mine.items.length) redirect("/host/catalog");
  const today = indiaToday();
  const day = sp.d && DAY.test(sp.d) ? sp.d : today;
  const items = [...mine.items].sort((a, b) => Number(b.on) - Number(a.on));
  const title = t("logOne", { kind });
  return (
    <>
      <TopBar main title={title} start={<Back href="/host/catalog/jobs" />} />
      <main className="step-enter mx-auto max-w-lg space-y-4 px-4 pt-2 pb-12">
        <KeepForm action={addCatalogJob} failed={tf("dropErr.save")} save={<Button type="submit" data-testid="save-job">{t("saveJob", { kind })}</Button>} className="space-y-4" data-testid="job-form">
          <input type="hidden" name="page" value={page.id} />
          <div className="grid grid-cols-[1fr_auto] gap-3">
            <div className="space-y-1.5">
              <label htmlFor="name" className={label}>{tf("customerName")}</label>
              <input id="name" name="name" className={input} maxLength={40} autoComplete="off" required />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="tower" className={label}>{tf("customerTower")}</label>
              <select id="tower" name="tower" className={`${input} w-24`} required defaultValue="">
                <option value="" disabled>
                  –
                </option>
                {TOWERS.map((tw) => (
                  <option key={tw} value={tw}>
                    {tw}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="flat" className={label}>{tf("customerFlat")}</label>
            <input id="flat" name="flat" className={input} inputMode="numeric" pattern="[0-9]{2,4}" maxLength={4} autoComplete="off" />
          </div>
          <fieldset className={`${card} space-y-1`}>
            <legend className="sr-only">{t("whatFor", { kind })}</legend>
            <p className={label}>{t("whatFor", { kind })}</p>
            <ul className="divide-y divide-line">
              {items.map((i) => (
                <li key={i.id} className="flex items-center gap-3 py-2">
                  <input type="hidden" name="item" value={i.id} />
                  <label htmlFor={`qty_${i.id}`} className="min-w-0 flex-1">
                    <span className="block break-words text-body text-ink">{i.name}</span>
                    <span className="block text-small text-ink-2">
                      {rupees(i.price)}
                      {i.unit ? ` · ${i.unit}` : ""}
                      {i.stock !== null ? ` · ${i.stock > 0 ? t("inStock", { n: i.stock }) : t("soldOut")}` : ""}
                    </span>
                  </label>
                  <input
                    id={`qty_${i.id}`}
                    name={`qty_${i.id}`}
                    aria-label={t("howMany", { name: i.name })}
                    className="min-h-12 w-16 rounded-chip border-[1.5px] border-field bg-surface px-2 text-center text-body text-ink"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={2}
                    placeholder="0"
                  />
                </li>
              ))}
            </ul>
          </fieldset>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(8.5rem,1fr))] gap-3">
            <DateField id="on" name="on" label={t("date", { kind })} labelClassName={label} defaultValue={day} min={addDays(today, -7)} max={addDays(today, 90)} required />
            <div className="space-y-1.5">
              <label htmlFor="note" className={label}>{t("jobNote")}</label>
              <input id="note" name="note" className={input} maxLength={80} placeholder={t("jobNoteHint", { kind })} />
            </div>
          </div>
        </KeepForm>
      </main>
    </>
  );
}

export default withWords("app/host/catalog/jobs/new/page", NewJobPage);
