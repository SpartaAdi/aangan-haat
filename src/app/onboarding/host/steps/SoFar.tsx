"use client";

import { useTranslations } from "next-intl";
import { useDeferredValue } from "react";
import { PageSoFar } from "@/components/aangan/onboarding/PageSoFar";
import { labelsFrom } from "@/lib/host/timings";
import type { Category } from "@/lib/onboarding/catalog";
import type { HostDraft } from "@/lib/onboarding/draft";
import { batchWhen } from "@/lib/roster/format";
import { endOf, firstToSave } from "@/lib/onboarding/setup";
import { rupees, toPaise } from "@/lib/rules/money";

/** The host's own page, growing: only what they have answered, word for word what a neighbour will read. */
export function SoFar({ d, first, bare }: { d: HostDraft; /** Only the sign, without the line of facts under it. */ bare?: boolean; /** A signed-in host's first name, as neighbours will read it on the sign. */ first?: string }) {
  const t = useTranslations("setup");
  const tCat = useTranslations("hostCategories");
  const tr = useTranslations("roster");
  const tw = useTranslations("when");
  const tp = useTranslations("pub");
  const tl = useTranslations("listing");
  // The board may paint a letter late on a slow phone; the box she types in never waits for it.
  const name = useDeferredValue(d.name.trim());
  const place = d.location === "clubhouse" ? tl("clubhouse") : d.tower ? tl("tower", { code: d.tower }) : "";
  const by = [first ? tp("by", { name: first }) : "", place].filter(Boolean).join(" · ");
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
  return <PageSoFar type={type} category={d.category} seed={d.id} over={t("soFar")} name={name} empty={t("soFarEmpty")} by={by} facts={bare ? undefined : facts} />;
}
