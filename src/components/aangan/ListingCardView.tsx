import { Bookmark, MapPin } from "lucide-react";
import Link from "next/link";
import { ViewTransition, type ReactNode } from "react";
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
  /** F3 · the kind of work in words ("Dance", "Tiffin"), first on the line that says what, for whom and when. */
  kind?: string;
  /** F3 (A23) · the dish on this kitchen's menu that the search found ("On the menu: Rajma chawal"). */
  dish?: string;
  /** Public surfaces show the tower, never the flat (CLAUDE.md rule 10). There is no flat field on purpose. */
  place: { kind: "tower"; code: string } | { kind: "clubhouse" };
  ageBand?: string;
  /** Already humanised, e.g. "Mon, Wed · 4:30–5:30 PM". */
  when?: string;
  /** R3a: a new weekly time that waits for its Monday ("From Mon, 28 Dec: Tue, Fri · 6–7 PM"). */
  newTimes?: string;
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
  /** R1: the page's code, so its name can travel from the card to the page. Once per screen, or left out. */
  travels?: string;
  /**
   * F3 · a row of a list (Home, Search, Saved): no box, a hairline between rows, and the lines always in one order:
   * name · what, for whom and when · who and where · price and seats. A line the host gave nothing for is left out.
   */
  row?: boolean;
  /**
   * F3 · the page's small painted sign (SignSquare), drawn on the server and handed in. It stands where a photo would
   * stand, only when there is none. Decoration: the name is beside it as text.
   */
  sign?: ReactNode;
};

const OPEN_PAGE = ["open-page"];

/**
 * R1 motion · a page opened from its card: the name moves from the card to the top of the page (220 ms), where the
 * browser can. Only for a tap on the card; Back and every other road stay still, and nothing waits for it.
 */
export function PageName({ code, children }: { code?: string; children: ReactNode }) {
  if (!code) return children;
  return (
    <ViewTransition name={`page-${code}`} share={{ "open-page": "page-name", default: "none" }} default="none">
      {children}
    </ViewTransition>
  );
}

/**
 * ListingCardView — S9c V-2: a compact rectangle (about 3 per screen at 320 px). F3: in a list it is a `row` (see the prop). Text on the left, one photo
 * thumbnail on the right. R1: without a photo there is no picture box, only the category's small sign beside the host's name.
 * The whole card opens the page; the big gallery lives there. R1: Save stands at the bottom right of
 * the card, never on a photo. Every number shown comes from props.
 * S9: no "use client" and no next-intl import (that would pull the language provider into the page bundle), so the
 * server-rendered feed ships no JS for it. Client screens use ListingCard, which passes useTranslations' t.
 */
export function ListingCardView({ t, ...props }: ListingCardProps & { t: ListingT }) {
  const { title, hostName, category, place, ageBand, when, newTimes, price, seatsLeft, rating, counts, towerKids, facts = [], photoUrl, photoCount, saved = false, onSaveChange, onOpen, href, saveSlot, note, className, testId, travels, row, kind, dish, sign } = props;
  const c = categoryClasses[category];
  const hasSave = !!saveSlot || !!onSaveChange;
  const showRating = rating && rating.count >= MIN_RATINGS;
  const what = [kind, ageBand && t("ages", { band: ageBand }), when].filter(Boolean).join(" · ");
  const whatLine = what ? <p className="text-small text-ink-2 break-words">{what}</p> : null;
  const square = !photoUrl && sign ? sign : null;
  const lastLine = !!price || seatsLeft !== undefined || (hasSave && !!photoUrl);
  const after = row ? "after:absolute after:inset-0 after:content-['']" : "after:absolute after:inset-0 after:rounded-card after:content-['']";

  return (
    // With a sign and no last line, the row stays tall enough for the sign (3.5rem) and the Save button below it.
    <article className={cn("relative", row ? "py-3" : "rounded-card bg-surface p-4 shadow-card", square && hasSave && !lastLine && "min-h-29", className)} data-testid={testId}>
      <div className="flex gap-3">
        <div className={cn("min-w-0 flex-1 space-y-0.5", hasSave && !price && seatsLeft === undefined && !photoUrl && !square && "pr-10")}>
          <PageName code={travels}>
            <h3 className="line-clamp-2 font-display text-h2 leading-snug text-ink break-words">
              {href ? (
                <Link href={href} prefetch={false} transitionTypes={travels ? OPEN_PAGE : undefined} className={after}>
                  {title}
                </Link>
              ) : onOpen ? (
                <button type="button" onClick={onOpen} className={cn("text-left", after)}>
                  {title}
                </button>
              ) : (
                title
              )}
            </h3>
          </PageName>

          {dish && (
            <p className="text-small font-semibold text-ink break-words" data-testid="card-dish">
              {t("onMenu", { dish })}
            </p>
          )}

          {row && whatLine}

          <p className="flex flex-wrap items-center gap-x-1.5 text-small text-ink-3">
            <CategoryIcon category={category} className={cn("size-4 shrink-0", c.ink)} strokeWidth={2} />
            <span className="min-w-0 break-words">{hostName}</span>
            <span aria-hidden>·</span>
            <span className="inline-flex items-center gap-1">
              <MapPin className="size-3.5" aria-hidden />
              {place.kind === "tower" ? t("tower", { code: place.code }) : t("clubhouse")}
            </span>
          </p>

          {note && <p className="text-small font-semibold text-warn-ink">{note}</p>}

          {!row && whatLine}

          {newTimes && <p className="text-small font-semibold text-ink break-words" data-testid="card-from">{newTimes}</p>}

          {showRating && (
            <p className="break-words text-small font-semibold text-ink" data-testid="card-stars">
              {t(rating.learners ? "ratingMixed" : "rating", { rating: displayRating(rating.average), count: rating.count })}
            </p>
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
        </div>
        {photoUrl ? (
          // F3: a tap on the photo is a tap on the row (the photo used to lie on top of the row's link and swallow it).
          <div className={cn("pointer-events-none relative size-21 shrink-0 self-start overflow-hidden rounded-chip", c.tint)} data-testid="card-thumb">
            {/* eslint-disable-next-line @next/next/no-img-element -- remote space photos arrive in S4 via the storage adapter */}
            <img src={photoUrl} alt="" className="size-full object-cover" loading="lazy" decoding="async" />
            {photoCount !== undefined && photoCount >= 2 && (
              <span className="absolute bottom-1 left-1 rounded-pill border border-white/40 bg-ink/70 px-1.5 py-0.5 text-small font-semibold leading-none text-white tabular-nums" data-testid="card-photo-count">
                {t("photoCount", { n: photoCount })}
              </span>
            )}
          </div>
        ) : square ? (
          <div className="pointer-events-none shrink-0 self-start" data-testid="card-sign">
            {square}
          </div>
        ) : null}
      </div>
      {lastLine && (
        // The Save button stands at the end of this line, so the line keeps its height and leaves room for it.
        <div className={cn("flex flex-wrap items-baseline gap-x-2 pt-1", hasSave && "min-h-8 pr-11")}>
          {price === "free" ? (
            <span className="num-value text-h2 leading-tight text-success-ink">{t("free")}</span>
          ) : price ? (
            <span className="min-w-0">
              <span className="num-value text-h2 leading-tight text-ink">{price.value}</span>
              {price.unit && <span className="ml-1 text-small text-ink-3">{price.unit}</span>}
            </span>
          ) : null}
          {seatsLeft !== undefined && <span className={cn("text-small font-semibold", seatsLeft <= 2 ? "text-warn-ink" : "text-ink-2")}>{t("seatsLeft", { count: seatsLeft })}</span>}
        </div>
      )}
      {saveSlot && <div className={cn("absolute bottom-1 z-10", row ? "-right-2" : "right-1")}>{saveSlot}</div>}
      {!saveSlot && onSaveChange && (
        <button type="button" aria-pressed={saved} aria-label={saved ? t("saved") : t("save")} onClick={() => onSaveChange(!saved)} className={cn("pressable absolute bottom-1 z-10 grid size-11 place-items-center rounded-pill text-ink-2", row ? "-right-2" : "right-1")}>
          <Bookmark className={cn("size-6", saved && "fill-brand text-brand")} aria-hidden />
        </button>
      )}
    </article>
  );
}
