import { Bookmark, MapPin } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import type { CategoryKey } from "@/design/tokens";
import { cn } from "@/lib/utils";
import { CategoryIcon, categoryClasses } from "./CategoryIcon";
import { FactChip } from "./FactChip";

/** Average rating is hidden until there are at least this many ratings (aangan-ui §3). The database sends nothing below it. */
export const MIN_RATINGS = 5;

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
  /** S13e: from 5 ratings only. `learners` = an adult learner rated too ("from 12 students and parents"). */
  rating?: { average: number; count: number; learners?: boolean };
  counts?: { interested: number; going: number; paid: number };
  /** "Children from your tower" — an aggregate count only. */
  towerKids?: number;
  /** Factual chips only, e.g. "FSSAI reg. no. on file". */
  facts?: string[];
  photoUrl?: string;
  /** S10: live photos on the page; a "1/3" pill shows on the thumbnail when there are 2 or more (no swipe in the card). */
  photoCount?: number;
};

/** The "listing" messages, from useTranslations (client) or getTranslations (server). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- next-intl's translator type differs between useTranslations and getTranslations
export type ListingT = (key: any, values?: any) => string;

export type ListingCardProps = ListingCardData & {
  saved?: boolean;
  onSaveChange?: (saved: boolean) => void;
  onOpen?: () => void;
  /** S9: the whole card opens this page (server-rendered feed; no JS). */
  href?: string;
  /** S9: the Save heart as a server form (zero JS); sits in the same contrast pill spot. */
  saveSlot?: ReactNode;
  /** S9: one plain factual line under the title (e.g. "No longer taking students"). */
  note?: string;
  className?: string;
  testId?: string;
};

/**
 * ListingCardView — S9c V-2: a compact rectangle (about 3 per screen at 320 px). Text on the left, one photo
 * thumbnail on the right (or the category icon on its tint when there is no photo); text is never on the photo.
 * The whole card opens the page; the big gallery lives there. Save sits in a contrast pill with a 1px border so it
 * reads on a pure-white or pure-black photo. Every number shown comes from props.
 * S9: no "use client" and no next-intl import (that would pull the language provider into the page bundle), so the
 * server-rendered feed ships no JS for it. Client screens use ListingCard, which passes useTranslations' t.
 */
export function ListingCardView({ t, ...props }: ListingCardProps & { t: ListingT }) {
  const { title, hostName, category, place, ageBand, when, price, seatsLeft, rating, counts, towerKids, facts = [], photoUrl, photoCount, saved = false, onSaveChange, onOpen, href, saveSlot, note, className, testId } = props;
  const c = categoryClasses[category];
  const showRating = rating && rating.count >= MIN_RATINGS;

  return (
    <article className={cn("relative flex gap-3 rounded-card bg-surface p-3 shadow-card", className)} data-testid={testId}>
      <div className="min-w-0 flex-1 space-y-1">
        <h3 className="line-clamp-2 text-body font-semibold leading-snug text-ink break-words">
          {href ? (
            <Link href={href} prefetch={false} className="after:absolute after:inset-0 after:rounded-card after:content-['']">
              {title}
            </Link>
          ) : onOpen ? (
            <button type="button" onClick={onOpen} className="text-left after:absolute after:inset-0 after:rounded-card after:content-['']">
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

        {note && <p className="text-small font-semibold text-warn-ink">{note}</p>}

        {(ageBand || when) && (
          <p className="text-small text-ink-2 break-words">
            {[ageBand && t("ages", { band: ageBand }), when].filter(Boolean).join(" · ")}
          </p>
        )}

        {showRating && (
          <p className="break-words text-small font-semibold text-ink" data-testid="card-stars">{t(rating.learners ? "ratingMixed" : "rating", { rating: displayRating(rating.average), count: rating.count })}</p>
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
          <p className="flex flex-wrap items-baseline gap-x-2 pt-0.5">
            {price === "free" ? (
              <span className="num-value text-h2 leading-tight text-success-ink">{t("free")}</span>
            ) : price ? (
              <span className="min-w-0">
                <span className="num-value text-h2 leading-tight text-ink">{price.value}</span>
                {price.unit && <span className="ml-1 text-small text-ink-3">{price.unit}</span>}
              </span>
            ) : null}
            {seatsLeft !== undefined && (
              <span className={cn("text-small font-semibold", seatsLeft <= 2 ? "text-warn-ink" : "text-ink-2")}>
                {t("seatsLeft", { count: seatsLeft })}
              </span>
            )}
          </p>
        )}
      </div>

      <div className={cn("relative size-24 shrink-0 self-start overflow-hidden rounded-chip", c.tint)} data-testid="card-thumb">
        {photoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- remote space photos arrive in S4 via the storage adapter
          <img src={photoUrl} alt="" className="size-full object-cover" loading="lazy" decoding="async" />
        ) : (
          <div className={cn("grid size-full place-items-center", c.ink)}>
            <CategoryIcon category={category} className="size-9 opacity-80" strokeWidth={1.75} />
            <span className="sr-only">{t("noPhoto")}</span>
          </div>
        )}
        {photoUrl && photoCount !== undefined && photoCount >= 2 && (
          <span className="absolute bottom-1 left-1 rounded-pill border border-white/40 bg-ink/70 px-1.5 py-0.5 text-small font-semibold leading-none text-white tabular-nums" data-testid="card-photo-count">
            {t("photoCount", { n: photoCount })}
          </span>
        )}
      </div>
      {/* Save: over the thumbnail's corner, above the card-wide link. */}
      {saveSlot && <div className="absolute right-1.5 top-1.5 z-10">{saveSlot}</div>}
      {!saveSlot && onSaveChange && (
        <button
          type="button"
          aria-pressed={saved}
          aria-label={saved ? t("saved") : t("save")}
          onClick={() => onSaveChange(!saved)}
          className="pressable absolute right-1.5 top-1.5 z-10 grid size-11 place-items-center rounded-pill border border-ink/10 bg-white/90 text-ink shadow-card backdrop-blur-sm"
        >
          <Bookmark className={cn("size-5", saved && "fill-brand text-brand")} aria-hidden />
        </button>
      )}
    </article>
  );
}
