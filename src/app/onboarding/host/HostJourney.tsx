"use client";

import { Building2, ShieldCheck } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { CategoryIcon } from "@/components/aangan/CategoryIcon";
import { Chip } from "@/components/aangan/Chip";
import { ChoiceCard } from "@/components/aangan/ChoiceCard";
import dynamic from "next/dynamic";
import { JourneyProgress } from "@/components/aangan/onboarding/JourneyProgress";
import { TowerPicker } from "@/components/aangan/TowerPicker";
import { Button } from "@/components/ui/button";
import { AUDIENCE, BUSINESS_TYPES, CATEGORIES, INTERESTS, TYPE_TO_CARD_CATEGORY, asksAudience, type AudienceBand, type BusinessType, type Category } from "@/lib/onboarding/catalog";
import { HOST_KEY, RESIDENT_KEY, isDraftComplete, loadResident, newHostDraft, parseHostDraft, parseResident, saveHostDraft, saveResident, type HostDraft } from "@/lib/onboarding/local";
import { useStored } from "@/lib/onboarding/useStored";
import type { contentProblem } from "@/lib/host/content";

// The preview card is only needed on step 4: load it then, not with the first screen.
const ListingCard = dynamic(() => import("@/components/aangan/ListingCard").then((m) => m.ListingCard), {
  loading: () => <div className="mt-4 aspect-[16/10] w-full rounded-card bg-sand" aria-hidden />,
});

const TYPE_TINT: Record<BusinessType, string> = {
  class: "bg-cat-learn-tint text-cat-learn-ink",
  food: "bg-cat-food-tint text-cat-food-ink",
  service: "bg-cat-services-tint text-cat-services-ink",
  made: "bg-cat-made-tint text-cat-made-ink",
  event: "bg-cat-events-tint text-cat-events-ink",
};

/** S9 Part B "Host this" from an idea or kit: what the new draft starts with. */
export type HostPrefill = { type: BusinessType; category: string; categoryOther: string; name: string };

export function HostJourney({
  step,
  both,
  fresh = false,
  prefill,
  homeTower,
  accountTower = null,
}: {
  step: number;
  both: boolean;
  /** S6c "Make another page": start a new draft */
  fresh?: boolean;
  prefill?: HostPrefill;
  /** S10c: the tower of a signed-in host's confirmed flat. Then "at home" means that tower, and there is no picker. */
  homeTower?: string;
  /** R3a: the tower in a signed-in person's account, confirmed or not: where her draft starts. She can change it. */
  accountTower?: string | null;
}) {
  const t = useTranslations("host");
  const tCat = useTranslations("hostCategories");
  const tContent = useTranslations("content");
  const tInt = useTranslations("categories");
  const router = useRouter();
  const nameId = useId();
  const otherId = useId();
  const stored = useStored(HOST_KEY, parseHostDraft);
  const resident = useStored(RESIDENT_KEY, parseResident);
  const interests: string[] = resident?.interests ?? [];

  // First visit: start a draft on the phone (writes to storage; the store re-renders us).
  // S6c "Make another page" (?new=1): always a new draft, once — never the page already saved.
  const freshDone = useRef(false);
  useEffect(() => {
    if (fresh && !freshDone.current) {
      freshDone.current = true;
      const draft = newHostDraft(accountTower);
      saveHostDraft(
        prefill
          ? { ...draft, ...prefill, nameIsSuggested: false, audience: asksAudience(prefill.type) ? draft.audience : ["everyone"] }
          : draft,
      );
    } else if (stored === null) saveHostDraft(newHostDraft(accountTower));
  }, [stored, fresh, prefill, accountTower]);

  // S10c: a confirmed flat decides the tower of an "at home" page (the database refuses any other).
  useEffect(() => {
    if (homeTower && stored && stored.location === "tower" && stored.tower !== homeTower) saveHostDraft({ ...stored, tower: homeTower });
  }, [homeTower, stored]);

  // The word lists load with the first screen that has a text box, not with the first screen.
  const [check, setCheck] = useState<typeof contentProblem | null>(null);
  useEffect(() => {
    if (step > 1) void import("@/lib/host/content").then((m) => setCheck(() => m.contentProblem), () => undefined);
  }, [step]);

  const d = stored;
  if (!d) return <main className="mx-auto min-h-dvh max-w-lg" aria-busy />;

  const update = (patch: Partial<HostDraft>) => saveHostDraft({ ...d, ...patch });

  const categoryLabel = (draft: HostDraft) => (draft.category === "other" ? draft.categoryOther.trim() : draft.category ? tCat(draft.category as Category) : "");
  const suggestedName = (type: BusinessType, label: string) => (label ? t(`basics.suggested.${type}`, { category: label }) : "");

  const q = (n: number) => `/onboarding/host?s=${n}${both ? "&both=1" : ""}`;
  const total = both ? 5 : 4;
  // S-AUDIT 2a: the database refuses the same words; say so here first.
  const refuse = (text: string) => {
    const bad = check?.(d.type, text);
    return bad ? tContent(bad.kind, { word: bad.word }) : null;
  };
  const otherProblem = d.category === "other" ? refuse(d.categoryOther) : null;
  const nameProblem = refuse(d.name);
  const canContinue =
    step === 1
      ? !!d.type
      : step === 2
        ? !!d.category && (d.category !== "other" || (!!d.categoryOther.trim() && !otherProblem))
        : step === 3
          ? isDraftComplete(d) && !nameProblem && !otherProblem
          : true;

  function withSuggestedName(draft: HostDraft): HostDraft {
    if (!draft.nameIsSuggested || !draft.type) return draft;
    return { ...draft, name: suggestedName(draft.type, categoryLabel(draft)).slice(0, 60) };
  }

  const next = () => {
    if (step < total) router.push(q(step + 1));
    else router.push("/signin?as=host");
  };

  return (
    <main className="mx-auto max-w-lg px-4 pb-44">
      <JourneyProgress firstLabel={t("progressFirst")} current={step} total={total + 1} label={t("stepOf", { step, total })} />
      {/* Only the step content animates: a transformed ancestor would pin the fixed bar to the page. */}
      <div key={step} className="step-enter">

      {step === 1 && (
        <section className="mt-6">
          <h1 className="font-display text-h1 text-ink">{t("type.title")}</h1>
          <div className="mt-4 space-y-3">
            {BUSINESS_TYPES.map((type) => (
              <ChoiceCard
                key={type}
                icon={<CategoryIcon category={TYPE_TO_CARD_CATEGORY[type]} />}
                iconClassName={TYPE_TINT[type]}
                title={t(`type.${type}.title`)}
                example={t(`type.${type}.example`)}
                selected={d.type === type}
                onClick={() =>
                  update({
                    type,
                    category: d.type === type ? d.category : null,
                    categoryOther: d.type === type ? d.categoryOther : "",
                    audience: asksAudience(type) ? d.audience : ["everyone"],
                  })
                }
              />
            ))}
          </div>
        </section>
      )}

      {step === 2 && d.type && (
        <section className="mt-6">
          <h1 className="font-display text-h1 text-ink">{t("category.title")}</h1>
          <div role="group" aria-label={t("category.title")} className="mt-4 flex flex-wrap gap-2">
            {[...CATEGORIES[d.type], "other"].map((c) => (
              <Chip key={c} selected={d.category === c} onSelectedChange={() => update(withSuggestedName({ ...d, category: c }))}>
                {c === "other" ? t("category.other") : tCat(c as Category)}
              </Chip>
            ))}
          </div>
          {d.category === "other" && (
            <div className="mt-4">
              <label htmlFor={otherId} className="block text-body font-semibold text-ink">
                {t("category.otherLabel")}
              </label>
              <input
                id={otherId}
                value={d.categoryOther}
                maxLength={40}
                autoComplete="off"
                onChange={(e) => update(withSuggestedName({ ...d, categoryOther: e.target.value }))}
                placeholder={t("category.otherPlaceholder")}
                aria-invalid={!!otherProblem}
                className="mt-2 min-h-12 w-full rounded-chip border-[1.5px] border-field bg-surface px-3 text-body text-ink outline-none focus:border-brand"
              />
              {otherProblem && (
                <p role="alert" className="mt-1.5 text-small font-semibold text-danger" data-testid="nogo-other">
                  {otherProblem}
                </p>
              )}
            </div>
          )}
        </section>
      )}
      {step === 2 && !d.type && <MissingStep onBack={() => router.push(q(1))} label={t("missing")} cta={t("missingCta")} />}

      {step === 3 && d.type && d.category && (
        <section className="mt-6">
          <h1 className="font-display text-h1 text-ink">{t("basics.title")}</h1>
          <div className="mt-4">
            <label htmlFor={nameId} className="block text-body font-semibold text-ink">
              {t("basics.nameLabel")}
            </label>
            <input
              id={nameId}
              value={d.name}
              maxLength={60}
              autoComplete="off"
              onChange={(e) => update({ name: e.target.value, nameIsSuggested: false })}
              className="mt-2 min-h-12 w-full rounded-chip border-[1.5px] border-field bg-surface px-3 text-body text-ink outline-none focus:border-brand"
            />
            {nameProblem ? (
              <p role="alert" className="mt-1.5 text-small font-semibold text-danger" data-testid="nogo-name">
                {nameProblem}
              </p>
            ) : (
              <p className="mt-1.5 text-small text-ink-3">{t("basics.nameHint")}</p>
            )}
          </div>

          <fieldset className="mt-6">
            <legend className="text-body font-semibold text-ink">{t("basics.whereLabel")}</legend>
            <div role="group" aria-label={t("basics.whereLabel")} className="mt-2 flex flex-wrap gap-2">
              <Chip selected={d.location === "tower"} onSelectedChange={() => update(homeTower ? { location: "tower", tower: homeTower } : { location: "tower" })}>
                <span className="inline-flex items-center gap-1.5">
                  <Building2 className="size-4 shrink-0" aria-hidden />
                  {homeTower ? t("basics.atHome", { tower: homeTower }) : d.tower ? t("basics.atTower", { tower: d.tower }) : t("basics.myTower")}
                </span>
              </Chip>
              <Chip selected={d.location === "clubhouse"} onSelectedChange={() => update({ location: "clubhouse" })}>
                {t("basics.clubhouse")}
              </Chip>
            </div>
            {d.location === "tower" && !homeTower && (
              <div className="mt-3">
                <TowerPicker value={d.tower} onChange={(tower) => update({ tower })} />
                <p className="mt-2 text-small text-ink-3" data-testid="tower-match-later">
                  {t("basics.matchLater")}
                </p>
              </div>
            )}
          </fieldset>

          {asksAudience(d.type) && (
            <fieldset className="mt-6">
              <legend className="text-body font-semibold text-ink">{t("basics.whoLabel")}</legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {AUDIENCE.map((b) => (
                  <Chip
                    key={b}
                    multi
                    selected={d.audience.includes(b)}
                    onSelectedChange={(on) => {
                      const rest = d.audience.filter((x): x is Exclude<AudienceBand, "everyone"> => x !== "everyone" && x !== b);
                      const nextAud: AudienceBand[] = on ? [...rest, b] : rest;
                      update({ audience: nextAud.length ? nextAud : ["everyone"] });
                    }}
                  >
                    {b === "adults" ? t("basics.adults") : t("basics.ages", { band: b.replace("-", "–") })}
                  </Chip>
                ))}
                <Chip selected={d.audience.includes("everyone")} onSelectedChange={() => update({ audience: ["everyone"] })}>
                  {t("basics.everyone")}
                </Chip>
              </div>
            </fieldset>
          )}
        </section>
      )}
      {step === 3 && (!d.type || !d.category) && <MissingStep onBack={() => router.push(q(d.type ? 2 : 1))} label={t("missing")} cta={t("missingCta")} />}

      {step === 4 && isDraftComplete(d) && (
        <section className="mt-6">
          <h1 className="font-display text-h1 text-ink">{t("preview.title")}</h1>
          <p className="mt-1 text-body text-ink-2">{t("preview.body")}</p>
          <div className="mt-4 flex items-start gap-3 rounded-card bg-cat-services-tint p-4 text-cat-services-ink">
            <ShieldCheck className="mt-0.5 size-5 shrink-0" aria-hidden />
            <p className="text-body font-semibold">{t("preview.banner")}</p>
          </div>
          <ListingCard
            className="mt-4"
            title={d.name.trim()}
            hostName={t("preview.you")}
            category={TYPE_TO_CARD_CATEGORY[d.type]}
            place={d.location === "clubhouse" ? { kind: "clubhouse" } : { kind: "tower", code: d.tower ?? "" }}
            ageBand={
              asksAudience(d.type) && !d.audience.includes("everyone")
                ? d.audience.map((b) => (b === "adults" ? t("basics.adults") : b.replace("-", "–"))).join(", ")
                : undefined
            }
          />
          <p className="mt-3 text-small text-ink-3">{t("preview.later")}</p>
        </section>
      )}
      {step === 4 && !isDraftComplete(d) && <MissingStep onBack={() => router.push(q(3))} label={t("missing")} cta={t("missingCta")} />}

      {step === 5 && (
        <section className="mt-6">
          <h1 className="font-display text-h1 text-ink">{t("both.title")}</h1>
          <div className="mt-4 flex flex-wrap gap-2">
            {INTERESTS.map((k) => (
              <Chip
                key={k}
                multi
                selected={interests.includes(k)}
                onSelectedChange={(on) => {
                  const nextList = on ? [...interests, k] : interests.filter((x) => x !== k);
                  saveResident({ ...loadResident(), interests: nextList as (typeof INTERESTS)[number][] });
                }}
              >
                <span className="inline-flex items-center gap-1.5">
                  <CategoryIcon category={k} className="size-4 shrink-0" />
                  {tInt(k)}
                </span>
              </Chip>
            ))}
          </div>
        </section>
      )}
      {/* S10d Part E: one line at the end of host onboarding about the Advanced features switch. */}
      {step === total && <p className="mt-6 text-small text-ink-2" data-testid="advanced-hint">{t("advancedHint")}</p>}
      </div>

      <div className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface px-4 pt-3">
        <div className="mx-auto max-w-lg">
          <Button onClick={next} disabled={!canContinue}>
            {step === total ? t("continueSignIn") : t("continue")}
          </Button>
          {step === total && <p className="mt-2 text-center text-small text-ink-3">{t("reassure")}</p>}
        </div>
      </div>
    </main>
  );
}

function MissingStep({ onBack, label, cta }: { onBack: () => void; label: string; cta: string }) {
  return (
    <section className="mt-6 rounded-card bg-surface p-5 shadow-card">
      <p className="text-body text-ink-2">{label}</p>
      <Button className="mt-4" variant="secondary" onClick={onBack}>
        {cta}
      </Button>
    </section>
  );
}
