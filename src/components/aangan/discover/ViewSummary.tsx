import { SlidersHorizontal } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { viewHref, type View } from "@/lib/discovery/feed";
import { filterOptions } from "./FeedControls";

/**
 * S9c A-1 (Aditya's Q-A default): the first line under search says what the feed below really shows — the chip,
 * the Learn & Play bucket and the filters in the address, nothing else ("Showing everything · B2 first",
 * "Showing Learn & Play · Movement · 5–7 yrs"). The welcome answers no longer appear here: they never filtered the
 * feed, so "Showing Food for 5–7" was not true. When the view is narrowed, one link goes back to everything.
 */
export async function ViewSummary({ view, tower }: { view: View; /** Signed-in tower: the feed puts it first. */ tower: string | null }) {
  const [t, tc, td, opts] = await Promise.all([getTranslations("homeView"), getTranslations("categories"), getTranslations("discover"), filterOptions()]);
  const parts: string[] = [];
  if (view.c) parts.push(view.c === "learn" ? tc("learn") : view.c === "food" ? tc("food") : tc("servicesMade"));
  if (view.b) parts.push(td(`buckets.${view.b}`));
  for (const o of opts) if (o.group === "seats" ? view.f.seats : view.f[o.group] === o.value) parts.push(o.label);
  const narrowed = parts.length > 0;
  const what = narrowed ? parts.join(" · ") : t("everything");
  const line = tower ? `${t("showing", { what })} · ${t("towerFirst", { tower })}` : t("showing", { what });
  // F3: with nothing chosen the line is no box any more: small words when the feed puts a tower first, and for a
  // guest only read aloud ("Showing everything" says nothing the list doesn't). Chosen something: the box, with the way back.
  if (!narrowed)
    return (
      <p className={tower ? "text-small text-ink-2" : "sr-only"} data-testid="view-summary" aria-live="polite">
        {line}
      </p>
    );
  return (
    <div className="flex items-center gap-2.5 rounded-card bg-brand-tint px-3.5 py-2" data-testid="view-summary">
      <SlidersHorizontal className="size-5 shrink-0 text-brand" aria-hidden />
      <p className="min-w-0 flex-1 break-words text-small font-semibold text-ink" aria-live="polite">
        {line}
      </p>
      <Link href={viewHref({ c: null, b: null, f: {} })} scroll={false} prefetch={false} className="pressable inline-flex min-h-11 shrink-0 items-center px-1 text-small font-semibold text-brand underline underline-offset-4" data-testid="view-clear">
        {t("clear")}
      </Link>
    </div>
  );
}
