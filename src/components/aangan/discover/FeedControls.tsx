import { Bookmark, Check, SlidersHorizontal } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { CategoryIcon, categoryClasses } from "@/components/aangan/CategoryIcon";
import {
  AGE_FILTERS,
  CHIPS,
  FILTER_GROUPS,
  PRICE_FILTERS,
  TIME_FILTERS,
  applyView,
  hasFilters,
  viewHref,
  type Bucket,
  type FilterGroup,
  type Filters,
  type LiveCard,
  type View,
} from "@/lib/discovery/feed";
import { cn } from "@/lib/utils";

import { MoreFilters } from "./MoreFilters";

const CHIP_ICON = { learn: "learn", food: "food", services: "services" } as const;

export type FilterOption = { group: FilterGroup; value: string; label: string };

/** Every quick-filter option in display order, labelled. Single days live in the sheet only. */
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

const isOn = (f: Filters, o: FilterOption) => (o.group === "seats" ? !!f.seats : f[o.group] === o.value);

/** Adds the one-off "fu" (filter used) marker the page turns into one analytics event. */
const withFu = (href: string, group: FilterGroup) => `${href}${href.includes("?") ? "&" : "?"}fu=${group}`;

function toggled(v: View, o: FilterOption): View {
  const f: Filters = { ...v.f };
  if (isOn(f, o)) delete f[o.group];
  else if (o.group === "seats") f.seats = true;
  else (f as Record<string, string>)[o.group] = o.value;
  return { ...v, f };
}

/**
 * The 3 big chips, Learn & Play's bucket row (only buckets with a live page) and, when the view has ≥ 6 live pages,
 * one row of quick filters (options with no match are hidden, never "(0)") + "More filters" (sheet loads on tap).
 * All links: server-rendered, the view lives in the URL.
 */
export async function FeedControls({ view, chipCards, buckets, showFilters, savedChip }: { view: View; /** Live pages in the current chip + bucket, before filters. */ chipCards: LiveCard[]; buckets: Bucket[]; showFilters: boolean; /** R3b: signed in; Saved left the bar and stands here. */ savedChip: boolean }) {
  const [t, tc, tn] = await Promise.all([getTranslations("discover"), getTranslations("categories"), getTranslations("nav")]);
  const chipLabel = { learn: tc("learn"), food: tc("food"), services: tc("servicesMade") };
  const opts = showFilters ? await filterOptions() : [];
  const quick = opts.filter((o) => o.group !== "day" || o.value === "weekdays" || o.value === "weekend");
  const visible = quick.filter((o) => isOn(view.f, o) || applyView(chipCards, { c: null, b: null, f: toggled(view, o).f }).length > 0);
  return (
    <div className="space-y-3">
      <nav aria-label={t("chipsLabel")}>
        {/* S9c V-13: one row of small chips (one line each, ≥ 44 px). R3a: it moves sideways like the row under it, as in
            the approved prototype; wrapped, it pushed the first page off a phone's first screen. */}
        <ul className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1" data-testid="chips">
          {CHIPS.map((c) => {
            const on = view.c === c;
            return (
              <li key={c} className="shrink-0">
                <Link
                  href={viewHref({ c: on ? null : c, b: null, f: {} })}
                  scroll={false}
                  prefetch={false}
                  aria-current={on ? "page" : undefined}
                  data-testid={`chip-${c}`}
                  className={cn(
                    "pressable inline-flex min-h-11 items-center gap-1.5 whitespace-nowrap rounded-pill border-[1.5px] px-3 py-1 text-small font-semibold leading-tight",
                    // R1: chosen = solid violet, like every chip in the app; the category keeps its colour in the icon.
                    on ? "border-brand bg-brand text-white" : "border-line bg-surface text-ink",
                  )}
                >
                  <CategoryIcon category={CHIP_ICON[c]} className={cn("size-5 shrink-0", !on && categoryClasses[CHIP_ICON[c]].ink)} />
                  <span>{chipLabel[c]}</span>
                </Link>
              </li>
            );
          })}
          {savedChip && (
            <li className="shrink-0">
              <Link href="/saved" prefetch={false} data-testid="chip-saved" className="pressable inline-flex min-h-11 items-center gap-1.5 whitespace-nowrap rounded-pill border-[1.5px] border-line bg-surface px-3 py-1 text-small font-semibold leading-tight text-ink">
                <Bookmark className="size-5 shrink-0 text-brand" aria-hidden />
                <span>{tn("saved")}</span>
              </Link>
            </li>
          )}
        </ul>
      </nav>

      {view.c === "learn" && buckets.length > 0 && (
        <ul className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1" aria-label={t("bucketsLabel")} data-testid="buckets">
          {buckets.map((b) => {
            const on = view.b === b;
            return (
              <li key={b} className="shrink-0">
                <Link
                  href={viewHref({ c: "learn", b: on ? null : b, f: view.f })}
                  scroll={false}
                  prefetch={false}
                  aria-current={on ? "page" : undefined}
                  data-testid={`bucket-${b}`}
                  className={cn("pressable inline-flex min-h-11 items-center whitespace-nowrap rounded-pill border px-3.5 text-small font-semibold", on ? "border-brand bg-brand text-white" : "border-line bg-surface text-ink")}
                >
                  {t(`buckets.${b}`)}
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      {showFilters && (
        <div className="-mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-1" data-testid="quick-filters">
          <MoreFilters
            view={view}
            options={opts}
            groups={FILTER_GROUPS.map((g) => ({ group: g, label: t(`filters.group.${g}`) }))}
          >
            <SlidersHorizontal aria-hidden className="size-4" />
            {t("filters.more")}
          </MoreFilters>
          {visible.map((o) => {
            const on = isOn(view.f, o);
            return (
              <Link
                key={`${o.group}-${o.value}`}
                href={on ? viewHref(toggled(view, o)) : withFu(viewHref(toggled(view, o)), o.group)}
                scroll={false}
                prefetch={false}
                aria-current={on ? "true" : undefined}
                data-testid={`qf-${o.group}-${o.value}`}
                // `relative`: the hidden word stays inside its chip, so the page can't scroll sideways.
                className={cn("pressable relative inline-flex min-h-11 shrink-0 items-center whitespace-nowrap rounded-pill border-[1.5px] px-3 text-small font-semibold", on ? "border-brand bg-brand text-white" : "border-line bg-surface text-ink")}
              >
                {on && <Check className="-ml-0.5 mr-1 size-4" strokeWidth={3} aria-hidden />}
                {o.label}
                {/* G.4: these are links, so "pressed" isn't theirs to say; the word is. */}
                {" "}
                <span className="sr-only">{t(on ? "filters.on" : "filters.off")}</span>
              </Link>
            );
          })}
          {hasFilters(view.f) && (
            <Link href={viewHref({ ...view, f: {} })} scroll={false} prefetch={false} className="pressable inline-flex min-h-11 shrink-0 items-center px-2 text-small font-semibold text-brand underline underline-offset-4" data-testid="qf-clear">
              {t("filters.clear")}
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
