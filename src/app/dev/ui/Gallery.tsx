"use client";

import { AnimatePresence, m } from "motion/react";
import { Check, FileCheck2, Home, MessageCircle, Search, ShieldQuestion, Users } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";
import { BottomSheet } from "@/components/aangan/BottomSheet";
import { CategoryIcon, categoryClasses } from "@/components/aangan/CategoryIcon";
import { CategoryTile } from "@/components/aangan/CategoryTile";
import { Chip } from "@/components/aangan/Chip";
import { ChoiceCard } from "@/components/aangan/ChoiceCard";
import { EmptyState } from "@/components/aangan/EmptyState";
import { FactChip } from "@/components/aangan/FactChip";
import { LangToggle } from "@/components/aangan/LangToggle";
import { ListingCard } from "@/components/aangan/ListingCard";
import { OTPInput } from "@/components/aangan/OTPInput";
import { ProgressSteps } from "@/components/aangan/ProgressSteps";
import { StatTile } from "@/components/aangan/StatTile";
import { StickyCTA } from "@/components/aangan/StickyCTA";
import { TopBar } from "@/components/aangan/TopBar";
import { TowerPicker } from "@/components/aangan/TowerPicker";
import { Button } from "@/components/ui/button";
import { categories, colors, line, radius, type CategoryKey } from "@/design/tokens";
import type { Locale } from "@/i18n/config";
import { tickVariants } from "@/lib/motion/presets";
import { notify } from "@/lib/toast";
import { formatCount, formatINR, humanDate } from "@/lib/rules/format";
import { cn } from "@/lib/utils";

type Mode = "sample" | "worst";

/** SAMPLE numbers, shown only on this preview-only page (CLAUDE.md rule 6). */
const SAMPLE = {
  sample: { fee: 1500, seats: 4, rating: { average: 4.8, count: 11 }, counts: { interested: 14, going: 9, paid: 7 }, towerKids: 3, collected: 10500, pending: 3000, present: 8, total: 9, matches: 12 },
  worst: { fee: 123456, seats: 0, rating: { average: 4.95, count: 999 }, counts: { interested: 999, going: 999, paid: 999 }, towerKids: 999, collected: 9876543, pending: 0, present: 0, total: 999, matches: 0 },
} as const;

const LINE_TOKEN = "line";
const tokenPair = (k: CategoryKey) => [categories[k].tint, categories[k].ink].join(" / ");
const CATEGORY_KEYS = Object.keys(categories) as CategoryKey[];
const AGE_BANDS = ["2–4", "5–7", "8–10", "11–13"];

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} data-testid={`section-${id}`} className="scroll-mt-20 border-t border-line pt-6">
      <h2 className="text-micro font-semibold uppercase tracking-micro text-ink-3">{title}</h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}

export function Gallery() {
  const t = useTranslations("devui");
  const tc = useTranslations("common");
  const tcat = useTranslations("categories");
  const tf = useTranslations("facts");
  const tcta = useTranslations("cta");
  const tu = useTranslations("units");
  const te = useTranslations("empty");
  const tch = useTranslations("choice");
  const locale = useLocale() as Locale;

  const [mode, setMode] = useState<Mode>("sample");
  const n = SAMPLE[mode];
  const d = (k: "title" | "host" | "hostStatement" | "upiName" | "fact1Date" | "statement") => t(`${mode}.${k}`);

  const [age, setAge] = useState<string | null>("5–7");
  const [cats, setCats] = useState<string[]>(["learn", "food"]);
  const [choice, setChoice] = useState<"family" | "host" | null>("family");
  const [saved, setSaved] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [otp, setOtp] = useState("");
  const [tower, setTower] = useState<string | null>(null);
  const [present, setPresent] = useState(false);

  const when = humanDate(new Date("2026-12-03T11:00:00Z"), new Date("2026-12-03T12:00:00Z"), {
    locale,
    units: { hr: tu("hr"), min: tu("min") },
  });
  const shortWhen = humanDate(new Date("2026-12-03T11:00:00Z"), undefined, { locale });
  const fee = formatINR(n.fee, locale);

  return (
    <>
      <TopBar title={t("title")} />
      <main className="mx-auto max-w-lg space-y-8 px-4 pb-24">
        <div className="rounded-card bg-marigold/25 p-4 text-small text-ink">
          <p className="font-semibold">{tc("sample").toUpperCase()}</p>
          <p className="mt-1">{t("notice")}</p>
        </div>

        <div role="group" aria-label={t("dataMode")} className="flex gap-2">
          <Chip selected={mode === "sample"} onSelectedChange={() => setMode("sample")}>
            {t("modeSample")}
          </Chip>
          <Chip selected={mode === "worst"} onSelectedChange={() => setMode("worst")}>
            {t("modeWorst")}
          </Chip>
        </div>

        <Section id="colours" title={t("colours")}>
          <ul className="grid grid-cols-2 gap-2">
            {Object.entries(colors).map(([name, hex]) => (
              <li key={name} className="flex items-center gap-2.5 rounded-card bg-surface p-2 shadow-card">
                <span className="size-10 shrink-0 rounded-chip border border-line" style={{ backgroundColor: hex }} />
                <span className="min-w-0">
                  <span className="block break-all text-small font-semibold text-ink">{name}</span>
                  <span className="block text-micro text-ink-3">{hex}</span>
                </span>
              </li>
            ))}
            <li className="flex items-center gap-2.5 rounded-card bg-surface p-2 shadow-card">
              <span className="size-10 shrink-0 rounded-chip border-2" style={{ borderColor: line }} />
              <span className="min-w-0">
                <span className="block text-small font-semibold text-ink">{LINE_TOKEN}</span>
                <span className="block break-all text-micro text-ink-3">{line}</span>
              </span>
            </li>
          </ul>
        </Section>

        <Section id="category-colours" title={t("categoryColours")}>
          <ul className="space-y-2">
            {CATEGORY_KEYS.map((k) => (
              <li key={k} className={cn("flex items-center gap-3 rounded-card p-3", categoryClasses[k].tint, categoryClasses[k].ink)}>
                <CategoryIcon category={k} className="size-6" />
                <span className="flex-1 font-semibold">{tcat(k)}</span>
                <span className="text-micro">{tokenPair(k)}</span>
              </li>
            ))}
          </ul>
        </Section>

        <Section id="type" title={t("type")}>
          <div className="space-y-2 rounded-card bg-surface p-4 shadow-card">
            <p className="font-display text-display text-ink">{t("typeDisplay")}</p>
            <p className="font-display text-h1 text-ink">{t("typeH1")}</p>
            <p className="font-display text-h2 text-ink">{t("typeH2")}</p>
            <p className="text-body text-ink-2">{t("typeBody")}</p>
            <p className="text-body font-semibold text-ink">{t("typeBody")}</p>
            <p className="text-small text-ink-3">{t("typeSmall")}</p>
            <p className="text-micro font-semibold uppercase tracking-micro text-ink-3">{t("typeMicro")}</p>
          </div>
        </Section>

        <Section id="radius" title={t("radius")}>
          <div className="flex items-end gap-3">
            {Object.entries(radius).map(([name, r]) => (
              <div key={name} className="text-center">
                <div className="size-16 border-2 border-brand bg-brand-tint" style={{ borderRadius: Math.min(r, 32) }} />
                <p className="mt-1 text-micro text-ink-3">{[name, r].join(" ")}</p>
              </div>
            ))}
          </div>
        </Section>

        <Section id="buttons" title={t("buttons")}>
          <p className="mb-3 text-small text-ink-3">{t("pressHint")}</p>
          <div className="space-y-3">
            <Button data-testid="btn-primary">{t("btnPrimary")}</Button>
            <Button variant="secondary">{t("btnSecondary")}</Button>
            <Button variant="whatsapp">
              <MessageCircle aria-hidden />
              {tc("shareWhatsapp")}
            </Button>
            <Button variant="ghost">{t("btnGhost")}</Button>
            <Button disabled>{t("btnDisabled")}</Button>
            <div className="flex flex-wrap gap-2">
              <Button size="md">{tc("copy")}</Button>
              <Button size="md" variant="secondary">
                {tc("change")}
              </Button>
            </div>
          </div>
        </Section>

        <Section id="chips" title={t("chips")}>
          <div className="flex flex-wrap gap-2">
            {AGE_BANDS.map((b) => (
              <Chip key={b} selected={age === b} onSelectedChange={() => setAge(age === b ? null : b)}>
                {t("ageBand", { band: b })}
              </Chip>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {CATEGORY_KEYS.map((k) => (
              <Chip
                key={k}
                multi
                selected={cats.includes(k)}
                onSelectedChange={(on) => setCats(on ? [...cats, k] : cats.filter((c) => c !== k))}
              >
                {tcat(k)}
              </Chip>
            ))}
          </div>
        </Section>

        <Section id="choice-cards" title={t("choiceCards")}>
          <div className="space-y-3">
            <ChoiceCard
              icon={<Search />}
              title={tch("familyTitle")}
              example={tch("familyBody")}
              selected={choice === "family"}
              onClick={() => setChoice("family")}
            />
            <ChoiceCard
              icon={<Home />}
              iconClassName="bg-cat-food-tint text-cat-food-ink"
              title={tch("hostTitle")}
              example={tch("hostBody")}
              selected={choice === "host"}
              onClick={() => setChoice("host")}
            />
          </div>
        </Section>

        <Section id="category-tiles" title={t("categoryTiles")}>
          <div className="grid grid-cols-3 gap-2">
            <CategoryTile category="learn" label={tcat("learn")} />
            <CategoryTile category="food" label={tcat("food")} />
            <CategoryTile category="services" label={tcat("servicesMade")} />
          </div>
        </Section>

        <Section id="listing-card" title={t("listingCard")}>
          <div className="space-y-4">
            <ListingCard
              title={d("title")}
              hostName={d("host")}
              category="learn"
              place={{ kind: "tower", code: mode === "worst" ? "B24" : "B2" }}
              ageBand="5–7"
              when={when}
              price={{ value: fee, unit: tu("perMonth") }}
              seatsLeft={n.seats}
              rating={n.rating}
              counts={n.counts}
              towerKids={n.towerKids}
              facts={[tf("societyPermission", { date: d("fact1Date") }), tf("hostStates", { statement: d("hostStatement") })]}
              saved={saved}
              onSaveChange={setSaved}
            />
            <ListingCard
              title={tcat("food")}
              hostName={d("host")}
              category="food"
              place={{ kind: "clubhouse" }}
              price="free"
              rating={{ average: 5, count: 4 }}
              facts={[tf("fssai")]}
            />
          </div>
        </Section>

        <Section id="stat-tiles" title={t("statTiles")}>
          <div className="grid grid-cols-2 gap-3">
            <StatTile value={formatINR(n.collected, locale)} label={t("statCollected")} tone="success" />
            <StatTile value={formatINR(n.pending, locale)} label={t("statPending")} tone={n.pending ? "warn" : "default"} />
            <StatTile value={`${formatCount(n.present, locale)} / ${formatCount(n.total, locale)}`} label={t("statPresent")} className="col-span-2" />
          </div>
        </Section>

        <Section id="progress" title={t("progress")}>
          <ProgressSteps
            steps={[
              { label: t("step1"), done: true },
              { label: t("step2"), done: true },
              { label: t("step3"), done: false },
              { label: t("step4"), done: false },
              { label: t("step5"), done: false },
            ]}
          />
        </Section>

        <Section id="sheet" title={t("sheet")}>
          <Button variant="secondary" onClick={() => setSheet(true)}>
            {t("openSheet")}
          </Button>
          <BottomSheet
            open={sheet}
            onOpenChange={setSheet}
            title={t("sheetTitle")}
            description={t("sheetBody")}
            footer={
              <Button onClick={() => setSheet(false)} disabled={n.matches === 0}>
                {t("sheetCta", { count: n.matches })}
              </Button>
            }
          >
            <div className="flex flex-wrap gap-2">
              {AGE_BANDS.map((b) => (
                <Chip key={b} selected={age === b} onSelectedChange={() => setAge(age === b ? null : b)}>
                  {t("ageBand", { band: b })}
                </Chip>
              ))}
            </div>
          </BottomSheet>
        </Section>

        <Section id="toast" title={t("toast")}>
          <Button
            variant="secondary"
            onClick={() =>
              void notify(t("toastText"), { duration: 5000, action: { label: tc("undo"), onClick: () => undefined } })
            }
          >
            {t("showToast")}
          </Button>
        </Section>

        <Section id="empty-state" title={t("emptyState")}>
          <EmptyState
            icon={<Search />}
            title={te("noResultsTitle")}
            tips={[te("tip1"), te("tip2"), te("tip3")]}
            cta={{ label: te("cta"), onClick: () => undefined }}
          />
        </Section>

        <Section id="fact-chips" title={t("factChips")}>
          <div className="flex flex-wrap gap-2">
            <FactChip icon={<FileCheck2 />} text={tf("fssai")} />
            <FactChip icon={<Users />} text={tf("societyPermission", { date: d("fact1Date") })} />
            <FactChip icon={<ShieldQuestion />} text={tf("hostStates", { statement: d("statement") })} />
          </div>
        </Section>

        <Section id="lang-toggle" title={t("langToggle")}>
          <LangToggle />
        </Section>

        <Section id="otp" title={t("otp")}>
          <OTPInput value={otp} onChange={setOtp} />
        </Section>

        <Section id="tower-picker" title={t("towerPicker")}>
          <TowerPicker value={tower} onChange={setTower} />
        </Section>

        <Section id="sticky-cta" title={t("stickyCta")}>
          <div className="space-y-3">
            <StickyCTA
              floating={false}
              action={<Button>{tcta("bookTrial", { when: shortWhen })}</Button>}
              reassurance={tcta("bookTrialReassure")}
            />
            <StickyCTA
              floating={false}
              price={{ value: fee, unit: tu("perMonth") }}
              action={<Button>{tcta("payUpi", { amount: fee, name: d("upiName") })}</Button>}
              reassurance={tcta("payReassure")}
            />
          </div>
        </Section>

        <Section id="motion" title={t("motion")}>
          <div className="flex items-center gap-4">
            <Button size="md" variant={present ? "secondary" : "primary"} onClick={() => setPresent((p) => !p)}>
              {present ? t("tickDone") : t("tickButton")}
            </Button>
            <span className="grid size-12 place-items-center rounded-pill bg-chip-neutral" aria-live="polite">
              <AnimatePresence>
                {present && (
                  <m.span
                    key="tick"
                    variants={tickVariants}
                    initial="hidden"
                    animate="shown"
                    exit="hidden"
                    className="grid size-12 place-items-center rounded-pill bg-success text-white"
                  >
                    <Check className="size-7" strokeWidth={3} aria-hidden />
                    <span className="sr-only">{t("tickDone")}</span>
                  </m.span>
                )}
              </AnimatePresence>
            </span>
          </div>
        </Section>
      </main>
    </>
  );
}
