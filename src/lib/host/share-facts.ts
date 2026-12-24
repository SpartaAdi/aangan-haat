import { createTranslator } from "next-intl";
import en from "@messages/en.json";
import { ageLabels, lowestFee, type LiveBatch } from "@/lib/discovery/feed";
import { formatINR } from "@/lib/rules/format";
import type { PublicPage } from "./public";

type Live = Extract<PublicPage, { state: "live" }>;
const t = createTranslator({ locale: "en", messages: en }) as (key: string, values?: Record<string, string>) => string;

/**
 * R1 · the lines on a page's share picture: ages, days, price, all from the page's own batches. A page without batches
 * (food, services) says what kind of thing it is instead ("Tailoring & alterations"). English only: the picture's letters can't be
 * joined in Hindi, and WhatsApp draws the page's name itself, in any script.
 */
export function shareFacts(page: Pick<Live, "batches" | "audience" | "category">): { kind: string | null; who: string | null; days: string | null; price: string | null } {
  const batches = (page.batches ?? []) as LiveBatch[];
  if (!batches.length) return { kind: page.category && page.category !== "other" ? t(`hostCategories.${page.category}`) : null, who: null, days: null, price: null };
  const ages = ageLabels({ batches, audience: page.audience });
  const kids = ages.filter((a) => a !== "adults");
  const who = [kids.length ? t("listing.ages", { band: kids.join(", ") }) : null, ages.includes("adults") ? t("pub.adults") : null].filter(Boolean).join(" · ");
  const days = [...new Set(batches.flatMap((b) => b.days))].sort((a, b) => a - b);
  const low = lowestFee(batches)!;
  const same = batches.every((b) => b.fee === low.fee && b.cycle === low.cycle);
  const amount = low.fee === 0 ? t("listing.free") : `${formatINR(low.fee, "en")} ${t(`roster.perCycle.${low.cycle}`)}`;
  return {
    kind: null,
    who: who || null,
    days: days.length === 7 ? t("when.everyDay") : days.map((d) => t(`when.d${d}`)).join(", "),
    price: same ? amount : low.fee === 0 ? t("shareImage.someFree") : t("shareImage.from", { price: amount }),
  };
}

/** Part of the picture's address: when a fee, a day or an age changes, the picture is a new one, never yesterday's price. */
export function shareKey(page: Pick<Live, "batches" | "audience" | "updated_at">): string {
  const text = JSON.stringify([page.updated_at, page.audience, (page.batches ?? []).map((b) => [b.days, b.age_band, b.age_band_to, b.fee, b.cycle])]);
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h * 33) ^ text.charCodeAt(i)) >>> 0;
  return h.toString(36);
}
