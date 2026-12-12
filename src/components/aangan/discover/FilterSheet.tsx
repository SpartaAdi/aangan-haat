"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { BottomSheet } from "@/components/aangan/BottomSheet";
import { Button } from "@/components/ui/button";
import { FILTER_GROUPS, viewHref, type FilterGroup, type Filters, type View } from "@/lib/discovery/feed";
import { cn } from "@/lib/utils";
import type { FilterOption } from "./FeedControls";

const isOn = (f: Filters, o: FilterOption) => (o.group === "seats" ? !!f.seats : f[o.group] === o.value);

/**
 * "More filters": one scroll, the same groups as the quick row (plus single days), a live count on the button
 * ("Show 3 classes", from /api/feed-count, debounced) and "Clear all" at the top. Nothing applies until "Show".
 */
export default function FilterSheet({
  open,
  onOpenChange,
  view,
  options,
  groups,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  view: View;
  options: FilterOption[];
  groups: { group: FilterGroup; label: string }[];
}) {
  const t = useTranslations("discover.filters");
  const router = useRouter();
  const [f, setF] = useState<Filters>(view.f);
  const [n, setN] = useState<number | null>(null);
  const href = viewHref({ ...view, f });
  const classes = view.c === "learn" || !!(f.day || f.time || f.price || f.seats);

  useEffect(() => {
    if (!open) return;
    const ctrl = new AbortController();
    const timer = setTimeout(() => {
      const q = href.includes("?") ? href.slice(href.indexOf("?")) : "";
      fetch(`/api/feed-count${q}`, { signal: ctrl.signal, cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((j: { n?: number } | null) => setN(typeof j?.n === "number" ? j.n : null))
        .catch(() => {});
    }, 250);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [href, open]);

  const toggle = (o: FilterOption) =>
    setF((cur) => {
      const next: Filters = { ...cur };
      if (isOn(cur, o)) delete next[o.group];
      else if (o.group === "seats") next.seats = true;
      else (next as Record<string, string>)[o.group] = o.value;
      return next;
    });

  const apply = () => {
    const changed = FILTER_GROUPS.find((g) => f[g] !== undefined && f[g] !== view.f[g]);
    onOpenChange(false);
    router.push(changed ? `${href}${href.includes("?") ? "&" : "?"}fu=${changed}` : href, { scroll: false });
  };

  return (
    <BottomSheet
      open={open}
      onOpenChange={onOpenChange}
      title={t("sheetTitle")}
      footer={
        <Button className="mb-3 w-full" size="lg" onClick={apply} disabled={n === 0} data-testid="filter-show">
          {n === null ? t("showLoading") : classes ? t("showClasses", { n }) : t("showPages", { n })}
        </Button>
      }
    >
      <div className="mb-2 flex justify-end">
        <button type="button" onClick={() => setF({})} className="pressable min-h-11 px-2 text-small font-semibold text-brand underline underline-offset-4" data-testid="filter-clear-all">
          {t("clearAll")}
        </button>
      </div>
      <div className="space-y-5">
        {groups.map(({ group, label }) => (
          <fieldset key={group}>
            <legend className="mb-2 text-micro font-semibold uppercase tracking-[0.05em] text-ink-2">{label}</legend>
            <div className="flex flex-wrap gap-2">
              {options
                .filter((o) => o.group === group)
                .map((o) => {
                  const on = isOn(f, o);
                  return (
                    <button
                      key={o.value}
                      type="button"
                      aria-pressed={on}
                      onClick={() => toggle(o)}
                      data-testid={`sf-${o.group}-${o.value}`}
                      className={cn(
                        "pressable inline-flex min-h-11 items-center rounded-chip border-[1.5px] px-3 text-small font-semibold",
                        on ? "border-brand bg-brand-tint text-brand" : "border-line bg-surface text-ink-2",
                      )}
                    >
                      {o.label}
                    </button>
                  );
                })}
            </div>
          </fieldset>
        ))}
      </div>
    </BottomSheet>
  );
}
