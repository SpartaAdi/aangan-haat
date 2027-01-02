"use client";

import dynamic from "next/dynamic";
import { useState, type ReactNode } from "react";
import type { FilterGroup, View } from "@/lib/discovery/feed";
import type { FilterOption } from "./FeedControls";

// S9d: starts downloading when the button is pressed, never on load.
const loadFilters = () => import("./FilterSheet");
// The sheet (Vaul + its logic) loads only on the first tap (DESIGN §5 budget).
const FilterSheet = dynamic(() => loadFilters(), { ssr: false });
// S9d · preload on intent: pressing starts the download. Not mounted early: the sheet copies the filters when it mounts.
const warmFilters = () => void loadFilters().catch(() => {});

export function MoreFilters({ view, options, groups, children, className }: { /** Icon and word ("Filters · 2"), drawn on the server. */ children: ReactNode; /** Its look, from the server too: solid when a filter is on. */ className: string; view: View; options: FilterOption[]; groups: { group: FilterGroup; label: string }[] }) {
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
        className={className}
        data-testid="more-filters"
      >
        {children}
      </button>
      {loaded && <FilterSheet open={open} onOpenChange={setOpen} view={view} options={options} groups={groups} />}
    </>
  );
}
