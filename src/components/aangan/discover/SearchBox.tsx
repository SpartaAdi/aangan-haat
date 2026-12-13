import { Search } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import type { DemandTerm } from "@/lib/discovery/synonyms";
import { MicButton, RecentSearches } from "./SearchExtras";

/**
 * S9 search (DESIGN S-08). A plain GET form to /search: works with no JS. Zero-click state while the box is focused
 * and empty (CSS only, globals.css `.search-wrap`): this phone's recent searches (device only) and what neighbours
 * are asking for (real counts, ≥ 2 people). The mic shows only where the browser has speech recognition.
 */
export async function SearchBox({ q = "", asking, open = false, autoFocus = false }: { q?: string; asking: Array<{ term: DemandTerm; n: number }>; /** Always show the panel (search with no results). */ open?: boolean; /** S9c: arriving to type (from an empty category). */ autoFocus?: boolean }) {
  const [t, locale] = await Promise.all([getTranslations("discover"), getLocale()]);
  return (
    <div className="search-wrap relative">
      <form action="/search" method="get" role="search" className="flex flex-wrap items-center gap-1 rounded-card border-[1.5px] border-ink/15 bg-surface pl-3 shadow-card focus-within:border-brand" data-testid="search-form">
        <Search className="size-5 shrink-0 text-ink-3" aria-hidden />
        <label htmlFor="q" className="sr-only">
          {t("searchLabel")}
        </label>
        <input
          id="q"
          name="q"
          type="search"
          enterKeyHint="search"
          autoComplete="off"
          maxLength={80}
          defaultValue={q}
          autoFocus={autoFocus}
          placeholder={t("searchPlaceholder")}
          className="min-h-12 min-w-0 flex-1 bg-transparent py-2 text-body text-ink outline-none placeholder:text-ink-3"
          data-testid="search-input"
        />
        <MicButton lang={locale === "hi" ? "hi-IN" : "en-IN"} labels={{ start: t("micStart"), listening: t("micListening"), failed: t("micFailed"), stop: t("micStop"), listeningLine: t("micListeningLine"), failedLine: t("micFailedLine") }} />
        <button type="submit" className="pressable grid size-11 shrink-0 place-items-center rounded-card text-brand" aria-label={t("searchGo")}>
          <Search className="size-5" aria-hidden />
        </button>
      </form>
      <div tabIndex={-1} className={`zero-click${open ? " zero-click-open" : ""} mt-2 space-y-3 outline-none rounded-card bg-surface p-4 shadow-card`} data-testid="zero-click">
        <RecentSearches labels={{ title: t("recentTitle"), clear: t("recentClear") }} />
        <section aria-labelledby="asking-title">
          <h2 id="asking-title" className="text-micro uppercase tracking-micro text-ink-3">
            {t("askingTitle")}
          </h2>
          {asking.length ? (
            <ul className="mt-1.5 flex flex-wrap gap-2" data-testid="asking-terms">
              {asking.map(({ term, n }) => (
                <li key={term}>
                  <Link href={`/search?q=${encodeURIComponent(t(`terms.${term}`))}`} prefetch={false} className="pressable inline-flex min-h-11 items-center rounded-pill bg-brand-tint px-3 text-small font-semibold text-brand">
                    {t("askingTerm", { term: t(`terms.${term}`), n })}
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-1 text-small text-ink-2">{t("askingNone")}</p>
          )}
        </section>
      </div>
    </div>
  );
}
