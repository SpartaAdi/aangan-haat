"use client";

import { useTranslations } from "next-intl";
import { PageSoFar } from "@/components/aangan/onboarding/SetupParts";
import { labelsFrom } from "@/lib/host/timings";
import { TYPE_TO_CARD_CATEGORY, type Category } from "@/lib/onboarding/catalog";
import type { HostDraft } from "@/lib/onboarding/draft";
import { batchWhen } from "@/lib/roster/format";
import { endOf, firstToSave } from "@/lib/onboarding/setup";
import { rupees, toPaise } from "@/lib/rules/money";

/** The host's own page, growing: only what they have answered, word for word what a neighbour will read. */
export function SoFar({ d }: { d: HostDraft }) {
  const t = useTranslations("setup");
  const tCat = useTranslations("hostCategories");
  const tr = useTranslations("roster");
  const tw = useTranslations("when");
  const f = d.first;
  const type = d.type!;
  const paise = toPaise(f.price);
  const price = paise === null || (type === "class" && !firstToSave("class", { ...f, days: [1], start: "16:00", ages: "adults" }, "x")) ? "" : rupees(paise);
  const facts = [
    d.category === "other" ? d.categoryOther.trim() : d.category ? tCat(d.category as Category) : "",
    type === "class" ? (f.days.length ? batchWhen(f.days, f.start, endOf(f), labelsFrom((k, v) => tw(k as never, v as never))) : "") : f.item.trim(),
    type === "class" && f.ages ? (f.ages === "adults" ? tr("adults") : tr("ages", { band: f.ages.replace("-", "–") })) : "",
    price && (type === "class" ? `${price} ${tr(`perCycle.${f.cycle}`)}` : price),
  ].filter(Boolean);
  return <PageSoFar category={TYPE_TO_CARD_CATEGORY[type]} over={t("soFar")} name={d.name.trim()} empty={t("soFarEmpty")} facts={facts} />;
}
