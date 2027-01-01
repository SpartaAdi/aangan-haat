import { Check, ThumbsUp } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { recommendSet } from "@/app/(resident)/trust-actions";
import { displayRating } from "@/components/aangan/ListingCardView";
import { loadRecommend } from "@/lib/trust/load";
import { sinceMonth, type PublicTrust } from "@/lib/trust/rules";

/** S13e · "4.6 ★ from 12 parents" beside the title: the same words and number as the card. Nothing below 5 ratings. */
export async function PageStars({ trust }: { trust: PublicTrust | undefined }) {
  if (!trust?.stars) return null;
  const t = await getTranslations("listing");
  const { avg, n, learners } = trust.stars;
  return (
    <p className="mt-1 break-words text-body-strong text-ink" data-testid="page-stars">
      {t(learners ? "ratingMixed" : "rating", { rating: displayRating(avg), count: n })}
    </p>
  );
}

/** One small line of facts the app has counted: since when, classes held (10+), neighbours who recommend (5+). */
export async function PageFacts({ trust, lead }: { trust: PublicTrust | undefined; /** F2: the society's name opens the line, so who, where and since when stand together under the sign. */ lead?: string }) {
  const [t, locale] = await Promise.all([getTranslations("trust"), getLocale()]);
  const month = trust?.since ? sinceMonth(trust.since, locale) : null;
  const facts = [month && t("since", { month }), trust?.classes && t("classes", { n: trust.classes }), trust?.recommends && t("neighbours", { n: trust.recommends })].filter(Boolean);
  if (!facts.length && !lead) return null;
  return (
    <p className="mt-1 break-words text-small text-ink-2">
      {lead && <span data-testid="page-who">{lead}</span>}
      {lead && facts.length > 0 && " · "}
      {facts.length > 0 && <span data-testid="page-facts">{facts.join(" · ")}</span>}
    </p>
  );
}

/** Recommend: a plain form like Save (no browser code). Only a resident with a confirmed flat gets it at all. */
export async function RecommendButton({ id, back }: { id: string; back: string }) {
  const [on, t] = await Promise.all([loadRecommend(id), getTranslations("trust")]);
  if (on === null) return null;
  return (
    <form action={recommendSet} id="recommend" className="scroll-mt-20 space-y-1" data-testid="recommend">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="back" value={back} />
      <input type="hidden" name="on" value={on ? "0" : "1"} />
      <button
        type="submit"
        aria-pressed={on}
        data-testid="recommend-button"
        className={`pressable inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-card border-[1.5px] border-brand px-4 py-2 text-center text-body font-semibold text-brand ${on ? "bg-brand-tint" : "bg-surface"}`}
      >
        {on ? <Check className="size-5 shrink-0" aria-hidden /> : <ThumbsUp className="size-5 shrink-0" aria-hidden />}
        <span className="min-w-0 break-words">{on ? t("recommended") : t("recommend")}</span>
      </button>
      <p className="text-center text-small text-ink-2">{t("recNote")}</p>
    </form>
  );
}
