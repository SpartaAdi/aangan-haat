import { getTranslations } from "next-intl/server";
import TrackOnce from "@/components/aangan/discover/TrackOnce";
import { cookies } from "next/headers";
import { TopBar } from "@/components/aangan/TopBar";
import { BackLink } from "@/components/aangan/BackLink";
import { DemandBox } from "@/components/aangan/discover/DemandBox";
import { FeedList } from "@/components/aangan/discover/FeedList";
import { SearchBox } from "@/components/aangan/discover/SearchBox";
import { RememberSearch } from "@/components/aangan/discover/SearchExtras";
import { accountOrGuest } from "@/lib/auth/guard";
import { orderFeed } from "@/lib/discovery/feed";
import { loadDemandTerms, loadSavedIds, loadSearch, loadTowerKids } from "@/lib/discovery/load";
import { expandQuery, type CategoryLabel } from "@/lib/discovery/synonyms";
import { withQuery } from "@/lib/discovery/url";
import { supabaseConfig } from "@/lib/supabase/config";
import en from "@messages/en.json";
import hi from "@messages/hi.json";


// Category labels in both languages: "नृत्य" finds dance whatever language the phone is set to.
const LABELS: CategoryLabel[] = [en, hi].flatMap((m) => Object.entries(m.hostCategories as Record<string, string>).map(([key, label]) => ({ key, label })));

type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** No search text in the title: page titles reach browser history and analytics pageviews. */
export const metadata = { title: "Search" };

/**
 * /search?q=… (DESIGN S-08): live pages only, matched on the server (name, category label EN/HI, type, bio + synonyms).
 * The text is only ever the q of this request: never logged, never stored; "Recent" lives on this phone only.
 */
export default async function SearchPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const q = (one(sp.q) ?? "").trim().slice(0, 80);
  const t = await getTranslations("discover");
  const tc = await getTranslations("common");
  const signedIn = (await cookies()).getAll().some((c) => c.name.startsWith("sb-")) && !!supabaseConfig();
  const { words, categories } = expandQuery(q, LABELS);
  const [account, found, kids, saved, asking] = await Promise.all([
    accountOrGuest(),
    loadSearch(words, categories),
    loadTowerKids(signedIn),
    loadSavedIds(signedIn),
    loadDemandTerms(),
  ]);
  const cards = orderFeed(found, account?.profile.tower?.code ?? null);
  const back = withQuery("/search", { q: q || null });
  const n = cards.length;
  const results = n === 0 ? "0" : n <= 3 ? "1-3" : "4+";
  return (
    <>
      <TopBar title={t("searchTitle")} start={<BackLink href="/" label={tc("back")} />} />
      <main className="mx-auto max-w-lg space-y-4 px-4 pt-2 pb-32">
        <SearchBox q={q} asking={asking} open={!!q && n === 0} />
        {q && <RememberSearch q={q} />}
        {q && n > 0 && (
          <>
            <p className="text-small text-ink-2" data-testid="search-count">
              {t("resultsN", { n })}
            </p>
            <FeedList cards={cards} kids={kids} saved={saved} back={back} testId="search-results" />
          </>
        )}
        {q && n === 0 && (
          <section className="space-y-4" data-testid="search-none">
            <div>
              <h2 className="font-display text-h2 text-ink">{t("noneTitle")}</h2>
              <p className="mt-1 text-body text-ink-2">{t("noneBody")}</p>
            </div>
            <DemandBox back={back} prefill={one(sp.ask)?.slice(0, 80) ?? q} asked={one(sp.asked)} />
          </section>
        )}
        {q && one(sp.asked) === undefined && <TrackOnce event="search_done" props={{ results, voice: one(sp.v) === "1" }} drop={["v"]} />}
        {one(sp.asked) === "1" && <TrackOnce event="demand_sent" props={{}} drop={["asked"]} />}
      </main>
    </>
  );
}
