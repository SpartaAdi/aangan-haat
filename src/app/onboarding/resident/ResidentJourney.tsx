"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { finishResidentJourney } from "@/app/onboarding/actions";
import { CategoryIcon } from "@/components/aangan/CategoryIcon";
import { Chip } from "@/components/aangan/Chip";
import { JourneyProgress } from "@/components/aangan/onboarding/JourneyProgress";
import { TowerPicker } from "@/components/aangan/TowerPicker";
import { Button } from "@/components/ui/button";
import { INTERESTS, KID_AGE_BANDS, type Interest, type KidAgeBand } from "@/lib/onboarding/catalog";
import { RESIDENT_KEY, emptyResident, parseResident, saveResident, type ResidentAnswers } from "@/lib/onboarding/local";
import { useStored } from "@/lib/onboarding/useStored";

export function ResidentJourney({ step }: { step: number }) {
  const t = useTranslations("resident");
  const tc = useTranslations("categories");
  const router = useRouter();
  const stored = useStored(RESIDENT_KEY, parseResident);
  const loaded = stored !== undefined;
  const a = stored ?? emptyResident;
  const [pending, start] = useTransition();
  const update = (next: ResidentAnswers) => saveResident(next);

  const toggle = <T extends string>(list: T[], v: T, on: boolean) => (on ? [...list, v] : list.filter((x) => x !== v));

  const answered = step === 1 ? !!a.tower : step === 2 ? a.interests.length > 0 : a.ages.length > 0 || a.noKids;
  const go = () => {
    if (step < 3) router.push(`/onboarding/resident?s=${step + 1}`);
    else start(() => finishResidentJourney());
  };

  return (
    <main className="mx-auto max-w-lg px-4 pb-40">
      <JourneyProgress firstLabel={t("progressFirst")} current={step} total={4} label={t("stepOf", { step, total: 3 })} />
      {/* Only the step content animates: a transformed ancestor would pin the fixed bar to the page. */}
      <div key={step} className="step-enter">

      {step === 1 && (
        <section className="mt-6">
          <h1 className="font-display text-h1 text-ink">{t("towerTitle")}</h1>
          <div className="mt-4">{loaded && <TowerPicker value={a.tower} onChange={(tower) => update({ ...a, tower })} />}</div>
        </section>
      )}

      {step === 2 && (
        <section className="mt-6">
          <h1 className="font-display text-h1 text-ink">{t("interestsTitle")}</h1>
          <p className="mt-1 text-body text-ink-2">{t("interestsHint")}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            {INTERESTS.map((k: Interest) => (
              <Chip key={k} multi selected={a.interests.includes(k)} onSelectedChange={(on) => update({ ...a, interests: toggle(a.interests, k, on) })}>
                <span className="inline-flex items-center gap-1.5">
                  <CategoryIcon category={k} className="size-4 shrink-0" />
                  {tc(k)}
                </span>
              </Chip>
            ))}
          </div>
        </section>
      )}

      {step === 3 && (
        <section className="mt-6">
          <h1 className="font-display text-h1 text-ink">{t("agesTitle")}</h1>
          <p className="mt-1 text-body text-ink-2">{t("agesHint")}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            {KID_AGE_BANDS.map((b: KidAgeBand) => (
              <Chip key={b} multi selected={a.ages.includes(b)} onSelectedChange={(on) => update({ ...a, noKids: false, ages: toggle(a.ages, b, on) })}>
                {t("ageBand", { band: b.replace("-", "–") })}
              </Chip>
            ))}
            <Chip selected={a.noKids} onSelectedChange={(on) => update({ ...a, noKids: on, ages: on ? [] : a.ages })}>
              {t("noKids")}
            </Chip>
          </div>
          <p className="mt-3 text-small text-ink-3">{t("agesPrivacy")}</p>
        </section>
      )}
      </div>

      <div className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface px-4 pt-3">
        <div className="mx-auto max-w-lg">
          <Button onClick={go} disabled={pending} variant={answered ? "primary" : "secondary"}>
            {answered ? (step === 3 ? t("showMe") : t("continue")) : t("skipQuestion")}
          </Button>
        </div>
      </div>
    </main>
  );
}
