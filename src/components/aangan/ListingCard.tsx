"use client";

import { Bookmark, MapPin } from "lucide-react";
import { useTranslations } from "next-intl";
import type { CategoryKey } from "@/design/tokens";
import { cn } from "@/lib/utils";
import { CategoryIcon, categoryClasses } from "./CategoryIcon";
import { FactChip } from "./FactChip";

/** Average rating is hidden until there are at least this many reviews (aangan-ui §3). */
export const MIN_REVIEWS_FOR_AVERAGE = 5;

/** One decimal, rounded DOWN: 4.95 shows as 4.9, never as 5.0 (no overstating). */
export function displayRating(average: number): string {
  return (Math.floor(average * 10 + 1e-9) / 10).toFixed(1);
}

export type ListingCardData = {
  title: string;
  hostName: string;
  category: CategoryKey;
  /** Public surfaces show the tower, never the flat (CLAUDE.md rule 10). There is no flat field on purpose. */
  place: { kind: "tower"; code: string } | { kind: "clubhouse" };
  ageBand?: string;
  /** Already humanised, e.g. "Mon, Wed · 4:30–5:30 PM". */
  when?: string;
  /** Formatted value + unit, or "free". */
  price?: { value: string; unit?: string } | "free";
  /** Computed from capacity. Omit when unknown — never estimate. */
  seatsLeft?: number;
  rating?: { average: number; count: number };
  counts?: { interested: number; going: number; paid: number };
  /** "Children from your tower" — an aggregate count only. */
  towerKids?: number;
  /** Factual chips only, e.g. "FSSAI reg. no. on file". */
  facts?: string[];
  photoUrl?: string;
};

type ListingCardProps = ListingCardData & {
  saved?: boolean;
  onSaveChange?: (saved: boolean) => void;
  onOpen?: () => void;
  className?: string;
};

/**
 * ListingCard — photo on top, all text BELOW it (never overlaid). Save sits in a contrast pill with a
 * 1px border so it reads on a pure-white or pure-black photo. Every number shown comes from props.
 */
export function ListingCard(props: ListingCardProps) {
  const t = useTranslations("listing");
  const { title, hostName, category, place, ageBand, when, price, seatsLeft, rating, counts, towerKids, facts = [], photoUrl, saved = false, onSaveChange, onOpen, className } = props;
  const c = categoryClasses[category];
  const showRating = rating && rating.count >= MIN_REVIEWS_FOR_AVERAGE;

  return (
    <article className={cn("relative overflow-hidden rounded-card bg-surface shadow-card", className)}>
      <div className={cn("relative aspect-[16/10] w-full", c.tint)}>
        {photoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- remote space photos arrive in S4 via the storage adapter
          <img src={photoUrl} alt="" className="size-full object-cover" loading="lazy" decoding="async" />
        ) : (
          <div className={cn("grid size-full place-items-center", c.ink)}>
            <CategoryIcon category={category} className="size-12 opacity-80" strokeWidth={1.75} />
            <span className="sr-only">{t("noPhoto")}</span>
          </div>
        )}
        {onSaveChange && (
          <button
            type="button"
            aria-pressed={saved}
            aria-label={saved ? t("saved") : t("save")}
            onClick={() => onSaveChange(!saved)}
            className="pressable absolute right-2 top-2 z-10 grid size-11 place-items-center rounded-pill border border-ink/10 bg-white/90 text-ink shadow-card backdrop-blur-sm"
          >
            <Bookmark className={cn("size-5", saved && "fill-brand text-brand")} aria-hidden />
          </button>
        )}
      </div>

      <div className="space-y-2 p-4">
        <h3 className="line-clamp-2 text-body font-semibold leading-snug text-ink break-words">
          {onOpen ? (
            <button type="button" onClick={onOpen} className="text-left after:absolute after:inset-0 after:content-['']">
              {title}
            </button>
          ) : (
            title
          )}
        </h3>

        <p className="flex flex-wrap items-center gap-x-1.5 text-small text-ink-3">
          <span className="min-w-0 break-words">{hostName}</span>
          <span aria-hidden>·</span>
          <span className="inline-flex items-center gap-1">
            <MapPin className="size-3.5" aria-hidden />
            {place.kind === "tower" ? t("tower", { code: place.code }) : t("clubhouse")}
          </span>
        </p>

        {(ageBand || when) && (
          <p className="text-small text-ink-2 break-words">
            {[ageBand && t("ages", { band: ageBand }), when].filter(Boolean).join(" · ")}
          </p>
        )}

        {showRating && (
          <p className="text-small font-semibold text-ink">{t("rating", { rating: displayRating(rating.average), count: rating.count })}</p>
        )}

        {counts && <p className="text-small text-ink-3">{t("counts", counts)}</p>}

        {towerKids !== undefined && towerKids > 0 && <p className="text-small text-ink-3">{t("towerKids", { count: towerKids })}</p>}

        {facts.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-0.5">
            {facts.map((f) => (
              <FactChip key={f} text={f} />
            ))}
          </div>
        )}

        {(price || seatsLeft !== undefined) && (
          <div className="flex items-end justify-between gap-3 border-t border-line pt-3">
            {price === "free" ? (
              <p className="font-display text-h2 leading-none text-success">{t("free")}</p>
            ) : price ? (
              <p className="min-w-0">
                <span className="font-display text-h2 leading-none text-ink tabular-nums">{price.value}</span>
                {price.unit && <span className="ml-1 text-small text-ink-3">{price.unit}</span>}
              </p>
            ) : (
              <span />
            )}
            {seatsLeft !== undefined && (
              <p className={cn("shrink-0 text-small font-semibold", seatsLeft <= 2 ? "text-warn" : "text-ink-2")}>
                {t("seatsLeft", { count: seatsLeft })}
              </p>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
