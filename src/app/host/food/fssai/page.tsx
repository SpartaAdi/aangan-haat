import { withWords } from "@/i18n/words";
import { SafeForm } from "@/components/aangan/KeepForm";
import { CheckCircle2, Clock, ExternalLink, XCircle } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { TopBar } from "@/components/aangan/TopBar";
import { Button } from "@/components/ui/button";
import { GUIDE_FACTS, GUIDE_STEPS, guideDate, loadGuide, type GuideKey } from "@/lib/food/guide";
import { loadFoodStatus } from "@/lib/food/load";
import { chosenFoodPage } from "@/lib/food/page";
import { submitFssai } from "../actions";
import { Back, Problem, card, input, label } from "../ui";

export const metadata = { title: "FSSAI registration" };
export const dynamic = "force-dynamic";

const FOSCOS = "https://foscos.fssai.gov.in";
const ERR = { digits: "errDigits", live: "liveLocked", save: "errGeneric" } as const;

/**
 * S11a Part B1–B3 · FSSAI. The 6-step guide (facts only: no promise of no renewal, never "proves hygiene"), the
 * 14-digit number, and where the check stands. Aangan looks the number up on FoSCoS by hand (admin, /admin/fssai).
 * Once the page is live the number is fixed here (changes go through Need help).
 * S13g2: the guide's words are the newest version saved at /admin/guide, or the built-in ones.
 */
async function FssaiPage({ searchParams }: { searchParams: Promise<{ e?: string; sent?: string; guide?: string; from?: string }> }) {
  const { supabase, page } = await chosenFoodPage("/host/food/fssai");
  const [t, locale, status, { guide }, sp] = await Promise.all([getTranslations("food"), getLocale(), loadFoodStatus(supabase, page.id), loadGuide(supabase), searchParams]);
  const line = (k: GuideKey) => guide?.words[locale === "hi" ? "hi" : "en"][k] ?? t(k);
  const st = status?.fssai_status ?? "none";
  const err = sp.e && sp.e in ERR ? t(ERR[sp.e as keyof typeof ERR]) : null;
  const canEdit = page.status === "draft" && st !== "checked";
  return (
    <>
      <TopBar main title={t("fssaiTitle")} start={<Back href={sp.from === "setup" ? "/onboarding/setup?s=food" : "/host"} />} />
      <main className="step-enter mx-auto max-w-lg space-y-4 px-4 pt-2 pb-12">
        <p className="text-body text-ink-2">{t("fssaiIntro")}</p>
        <Problem text={err} />

        {st !== "none" && (
          <section className={card} aria-live="polite" data-testid="fssai-status" data-status={st}>
            <p className="flex items-start gap-2 text-body-strong text-ink">
              {st === "checked" ? (
                <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-success" aria-hidden />
              ) : st === "pending" ? (
                <Clock className="mt-0.5 size-5 shrink-0 text-warn" aria-hidden />
              ) : (
                <XCircle className="mt-0.5 size-5 shrink-0 text-danger" aria-hidden />
              )}
              <span className="min-w-0 break-words">
                {st === "checked"
                  ? t("statusChecked")
                  : st === "pending"
                    ? t("statusPending")
                    : t("statusRejected", { reason: status?.reason ? t(`reason.${status.reason}`) : "" })}
              </span>
            </p>
            {status?.fssai_no && <p className="mt-1 text-body text-ink-2">{t("chipNo", { no: status.fssai_no })}</p>}
            {st === "rejected" && status?.reason_note && <p className="mt-1 break-words text-body text-ink">{status.reason_note}</p>}
            {st === "rejected" && <p className="mt-1 text-small text-ink-2">{t("fixAndResend")}</p>}
          </section>
        )}

        {sp.from === "setup" ? null : canEdit ? ( // From set-up only the guide is read: the number box is one step back.
          <SafeForm action={submitFssai} failed={t("dropErr.save")} className={`${card} space-y-3`} data-testid="fssai-form">
            <input type="hidden" name="page" value={page.id} />
            <label htmlFor="fssai" className={label}>{t("numberLabel")}</label>
            <input
              id="fssai"
              name="fssai"
              className={`${input} tracking-wider tabular-nums`}
              inputMode="numeric"
              autoComplete="off"
              maxLength={17}
              defaultValue={status?.fssai_no ?? ""}
              aria-describedby="fssai-hint"
              required
            />
            <p id="fssai-hint" className="text-small text-ink-2">{t("numberHint")}</p>
            <Button type="submit" data-testid="fssai-submit">{t("submit")}</Button>
          </SafeForm>
        ) : (
          page.status !== "draft" && <p className="text-small text-ink-2">{t("liveLocked")}</p>
        )}

        <details className={card} open={st === "none" || sp.guide === "1"} data-testid="fssai-guide">
          <summary className="pressable flex min-h-11 cursor-pointer items-center text-body-strong text-brand">{t("noNumber")}</summary>
          <h2 className="mt-2 font-display text-h2 text-ink">{t("guideTitle")}</h2>
          <ol className="mt-2 list-decimal space-y-2 pl-6 text-body text-ink">
            {GUIDE_STEPS.map((k) => (
              <li key={k} className="break-words">{line(k)}</li>
            ))}
          </ol>
          <ul className="mt-3 space-y-1 text-small text-ink-2">
            {GUIDE_FACTS.map((k) => (
              <li key={k} className="break-words">{line(k)}</li>
            ))}
          </ul>
          {guide && <p className="mt-3 text-small text-ink-2" data-testid="guide-checked">{t("guideChecked", { date: guideDate(guide.checkedOn, locale) })}</p>}
          <a
            href={FOSCOS}
            target="_blank"
            rel="noopener noreferrer"
            className="pressable mt-3 inline-flex min-h-11 items-center gap-2 text-body font-semibold text-brand underline underline-offset-4"
            data-testid="foscos-link"
          >
            {t("guideLink")}
            <ExternalLink className="size-4" aria-hidden />
          </a>
        </details>
      </main>
    </>
  );
}

export default withWords("app/host/food/fssai/page", FssaiPage);
