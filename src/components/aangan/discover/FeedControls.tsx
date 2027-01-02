import { SlidersHorizontal } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { CategoryIcon, categoryClasses } from "@/components/aangan/CategoryIcon";
import {
  AGE_FILTERS,
  CHIPS,
  FILTER_GROUPS,
  PRICE_FILTERS,
  TIME_FILTERS,
  viewHref,
  type Bucket,
  type FilterGroup,
  type View,
} from "@/lib/discovery/feed";
import { cn } from "@/lib/utils";

import { MoreFilters } from "./MoreFilters";

const CHIP_ICON = { learn: "learn", food: "food", services: "services" } as const;

export type FilterOption = { group: FilterGroup; value: string; label: string };

/** Every filter option in display order, labelled. */
export async function filterOptions(): Promise<FilterOption[]> {
  const t = await getTranslations("discover.filters");
  const tw = await getTranslations("when");
  return [
    ...AGE_FILTERS.map((v) => ({ group: "age" as const, value: v, label: v === "adults" ? t("adults") : t("age", { band: v.replace("-", "–") }) })),
    { group: "day", value: "weekdays", label: t("weekdays") },
    { group: "day", value: "weekend", label: t("weekend") },
    ...["1", "2", "3", "4", "5", "6", "7"].map((v) => ({ group: "day" as const, value: v, label: tw(`d${v}` as never) })),
    ...TIME_FILTERS.map((v) => ({ group: "time" as const, value: v, label: t(v) })),
    ...PRICE_FILTERS.map((v) => ({ group: "price" as const, value: v, label: v === "free" ? t("free") : t("upTo", { amount: Number(v).toLocaleString("en-IN") }) })),
    { group: "seats", value: "1", label: t("seats") },
  ];
}

/**
 * F3 · one row: "Filters" (only when the view has ≥ 6 live pages; it says how many are on, and the sheet loads on the
 * tap) and the 3 big chips. Under it, inside Learn & Play, the bucket row (only buckets with a live page).
 * Until 2 Jan 2027 a third row of quick-filter chips stood here and pushed the first listing off a small phone's
 * first screen; every one of those filters is in the sheet. Chips are links: server-rendered, the view lives in the URL.
 */
export async function FeedControls({ view, buckets, showFilters }: { view: View; buckets: Bucket[]; showFilters: boolean }) {
  const [t, tc] = await Promise.all([getTranslations("discover"), getTranslations("categories")]);
  const chipLabel = { learn: tc("learn"), food: tc("food"), services: tc("servicesMade") };
  const on = FILTER_GROUPS.filter((g) => view.f[g] !== undefined).length;
  return (
    <div className="space-y-3">
      {/* S9c V-13: one row of small chips (one line each, ≥ 44 px). R3a: it moves sideways; wrapped, it pushed the
          first page off a phone's first screen. */}
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        {showFilters && (
          <MoreFilters
            view={view}
            options={await filterOptions()}
            groups={FILTER_GROUPS.map((g) => ({ group: g, label: t(`filters.group.${g}`) }))}
            className={cn(
              "pressable inline-flex min-h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-pill border-[1.5px] px-3 text-small font-semibold",
              on ? "border-brand bg-brand text-white" : "border-line bg-surface text-ink",
            )}
          >
            <SlidersHorizontal aria-hidden className="size-4" />
            <span data-testid="filters-on" data-n={on}>
              {on ? t("filters.buttonOn", { n: on }) : t("filters.button")}
            </span>
          </MoreFilters>
        )}
        <nav aria-label={t("chipsLabel")} className="shrink-0">
          <ul className="flex gap-2" data-testid="chips">
            {CHIPS.map((c) => {
              const chosen = view.c === c;
              return (
                <li key={c} className="shrink-0">
                  <Link
                    href={viewHref({ c: chosen ? null : c, b: null, f: {} })}
                    scroll={false}
                    prefetch={false}
                    aria-current={chosen ? "page" : undefined}
                    data-testid={`chip-${c}`}
                    className={cn(
                      "pressable inline-flex min-h-11 items-center gap-1.5 whitespace-nowrap rounded-pill border-[1.5px] px-3 py-1 text-small font-semibold leading-tight",
                      // R1: chosen = solid violet, like every chip in the app; the category keeps its colour in the icon.
                      chosen ? "border-brand bg-brand text-white" : "border-line bg-surface text-ink",
                    )}
                  >
                    <CategoryIcon category={CHIP_ICON[c]} className={cn("size-5 shrink-0", !chosen && categoryClasses[CHIP_ICON[c]].ink)} />
                    <span>{chipLabel[c]}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>

      {view.c === "learn" && buckets.length > 0 && (
        <ul className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1" aria-label={t("bucketsLabel")} data-testid="buckets">
          {buckets.map((b) => {
            const chosen = view.b === b;
            return (
              <li key={b} className="shrink-0">
                <Link
                  href={viewHref({ c: "learn", b: chosen ? null : b, f: view.f })}
                  scroll={false}
                  prefetch={false}
                  aria-current={chosen ? "page" : undefined}
                  data-testid={`bucket-${b}`}
                  className={cn("pressable inline-flex min-h-11 items-center whitespace-nowrap rounded-pill border px-3.5 text-small font-semibold", chosen ? "border-brand bg-brand text-white" : "border-line bg-surface text-ink")}
                >
                  {t(`buckets.${b}`)}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
