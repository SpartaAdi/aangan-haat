import { Bookmark } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { saveToggle } from "@/app/(resident)/discover-actions";
import { ListingCardView, type ListingCardData } from "@/components/aangan/ListingCardView";
import { SignSquare } from "@/components/aangan/sign/Sign";
import type { Locale } from "@/i18n/config";
import { dayDate } from "@/lib/attendance/format";
import { ageLabels, lowestFee, nextClass, waitingTimes, type LiveCard } from "@/lib/discovery/feed";
import { labelsFrom, timeRange } from "@/lib/host/timings";
import { pagePath, photoUrl } from "@/lib/host/rules";
import { TYPE_TO_CARD_CATEGORY } from "@/lib/onboarding/catalog";
import { batchWhen } from "@/lib/roster/format";
import { formatINR } from "@/lib/rules/format";
import { supabaseConfig } from "@/lib/supabase/config";

/**
 * Feed rows (server-rendered, no JS): facts only, every number from the database. Next class = the soonest weekly
 * class ("Thu 4:30 PM"), price = the lowest active fee, seats left = the batch of that next class (busiest-day rule),
 * "N children from your tower" only when the server sent a count (≥ 3, own tower, signed in). S13e: stars only when the
 * server sent them (from 5 ratings). No counts of interested / going (V1.1).
 * R3a: a new weekly time that starts next Monday stands on its own line, so nobody comes at the wrong hour this week.
 */
export async function FeedList({
  cards,
  kids = {},
  saved,
  back,
  testId = "feed",
  anchors = true,
  dishes,
}: {
  cards: LiveCard[];
  kids?: Record<string, number>;
  saved: Set<string>;
  back: string;
  testId?: string;
  /** false for a second list of the same cards on one screen (Trending): ids must stay unique. */
  anchors?: boolean;
  /** F3 (A23) · page id → the dish on its menu that the search words found. */
  dishes?: Record<string, string>;
}) {
  const [t, tl, tw, tr, tk, locale] = await Promise.all([
    getTranslations("discover"),
    getTranslations("listing"),
    getTranslations("when"),
    getTranslations("roster"),
    getTranslations("hostCategories"),
    getLocale() as Promise<Locale>,
  ]);
  const L = labelsFrom((k, v) => tw(k as never, v as never));
  const base = supabaseConfig()?.url ?? "";
  const toData = (c: LiveCard): ListingCardData => {
    const next = nextClass(c.batches);
    const fee = lowestFee(c.batches);
    const seatsBatch = next ? c.batches[next.batch] : undefined;
    const bands = ageLabels(c);
    const waits = waitingTimes(c.batches);
    const [w] = waits;
    return {
      title: c.name,
      dish: dishes?.[c.id],
      kind: (c.category === "other" ? c.category_other : tk.has(c.category as never) ? tk(c.category as never) : null) ?? undefined,
      hostName: c.host_first_name ?? t("host"),
      category: TYPE_TO_CARD_CATEGORY[c.type],
      place: c.location_kind === "clubhouse" ? { kind: "clubhouse" } : { kind: "tower", code: c.tower ?? "" },
      ageBand: bands.length ? bands.map((b) => (b === "adults" ? t("adults") : b)).join(", ") : undefined,
      when: next ? `${L.days[next.dow - 1]} ${timeRange(next.start)}` : undefined,
      newTimes: !w
        ? undefined
        : waits.length > 1
          ? tw("newTimesFrom", { date: dayDate(w.from, locale) })
          : tw("fromDayTimes", { date: dayDate(w.from, locale), when: batchWhen(w.days, w.batch.start, w.batch.end, L, w.batch.day_times) }),
      price: fee ? (fee.fee === 0 ? "free" : { value: formatINR(fee.fee, locale), unit: tr(`perCycle.${fee.cycle}`) }) : undefined,
      seatsLeft: seatsBatch ? (seatsBatch.full ? 0 : seatsBatch.seats_left) : undefined,
      towerKids: kids[c.id] && kids[c.id]! >= 3 ? kids[c.id] : undefined,
      photoUrl: c.photo ? photoUrl(base, c.id, c.photo, "small") : undefined,
      photoCount: c.photo_count,
      rating: c.stars ? { average: c.stars.avg, count: c.stars.n, learners: c.stars.learners } : undefined,
    };
  };
  return (
    // F3: rows with a hairline between them, not boxes. Every row has the same lines in the same order.
    <ul className="stagger-in divide-y divide-line border-y border-line" data-testid={testId}>
      {cards.map((c) => {
        const isSaved = saved.has(c.id);
        return (
          <li key={c.id} id={anchors ? `c-${c.code}` : undefined} data-type={c.type} className="scroll-mt-20">
            <ListingCardView
              t={tl}
              {...toData(c)}
              row
              // The page's own small sign where it has no photo: kind colour, its frame, a drawing, two letters of its name.
              sign={c.photo ? undefined : <SignSquare type={c.type} category={c.category} seed={c.id} name={c.name} />}
              testId={anchors ? "feed-card" : "trending-card"}
              travels={anchors ? c.code : undefined}
              href={pagePath(c.code, c.name)}
              saveSlot={
                <form action={saveToggle}>
                  <input type="hidden" name="id" value={c.id} />
                  <input type="hidden" name="code" value={c.code} />
                  <input type="hidden" name="back" value={back} />
                  <button
                    type="submit"
                    aria-pressed={isSaved}
                    aria-label={isSaved ? tl("saved") : tl("save")}
                    data-testid="save-heart"
                    className="pressable grid size-11 place-items-center rounded-pill text-ink-2"
                  >
                    <Bookmark className={isSaved ? "size-6 fill-brand text-brand" : "size-6"} aria-hidden />
                  </button>
                </form>
              }
            />
          </li>
        );
      })}
    </ul>
  );
}
