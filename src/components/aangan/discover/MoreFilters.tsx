"use client";

import { SlidersHorizontal } from "lucide-react";
import { useTranslations } from "next-intl";
import dynamic from "next/dynamic";
import { useState } from "react";
import type { FilterGroup, View } from "@/lib/discovery/feed";
import type { FilterOption } from "./FeedControls";

// The sheet (Vaul + its logic) loads only on the first tap (DESIGN §5 budget).
const FilterSheet = dynamic(() => import("./FilterSheet"), { ssr: false });
// S9d: starts downloading when the button is pressed, never on load.
const loadFilters = () => import("./FilterSheet");
// S9d · preload on intent: pressing starts the download. Not mounted early: the sheet copies the filters when it mounts.
const warmFilters = () => void loadFilters().catch(() => {});

export function MoreFilters({ view, options, groups }: { view: View; options: FilterOption[]; groups: { group: FilterGroup; label: string }[] }) {
  const t = useTranslations("discover.filters");
  const [open, setOpen] = useState(false);
  const [loaded, setLoaded] = useState(false);
  return (
    <>
      <button
        onPointerDown={warmFilters}
        type="button"
        onClick={() => {
          setLoaded(true);
          setOpen(true);
        }}
        className="pressable inline-flex min-h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-pill border-[1.5px] border-line bg-surface px-3 text-small font-semibold text-ink-2"
        data-testid="more-filters"
      >
        <SlidersHorizontal aria-hidden className="size-4" />
        {t("more")}
      </button>
      {loaded && <FilterSheet open={open} onOpenChange={setOpen} view={view} options={options} groups={groups} />}
    </>
  );
}
