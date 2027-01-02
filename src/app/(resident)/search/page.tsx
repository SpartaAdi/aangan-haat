import { withWords } from "@/i18n/words";
import { getTranslations } from "next-intl/server";
import TrackOnce from "@/components/aangan/discover/TrackOnce";
import { cookies } from "next/headers";
import { TopBar } from "@/components/aangan/TopBar";
import { BackLink } from "@/components/aangan/BackLink";
import { DemandBox } from "@/components/aangan/discover/DemandBox";
import { FeedList } from "@/components/aangan/discover/FeedList";
import { SearchBox } from "@/components/aangan/discover/SearchBox";
import { RememberSearch } from "@/components/aangan/discover/SearchExtras";
import { StartOwnLink } from "@/components/aangan/discover/StartOwnLink";
import { accountOrGuest } from "@/lib/auth/guard";
import { orderFeed } from "@/lib/discovery/feed";
import { dishWords } from "@/lib/discovery/dishes";
import { loadDemandTerms, loadDishes, loadSavedIds, loadSearch, loadTowerKids } from "@/lib/discovery/load";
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
 * F3 (A23): also a kitchen that has the dish on its menu ("rajma"); its row says which dish matched.
 * The text is only ever the q of this request: never logged, never stored; "Recent" lives on this phone only.
 */
async function SearchPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const q = (one(sp.q) ?? "").trim().slice(0, 80);
  const t = await getTranslations("discover");
  const tc = await getTranslations("common");
  const signedIn = (await cookies()).getAll().some((c) => c.name.startsWith("sb-")) && !!supabaseConfig();
  const { words, categories } = expandQuery(q, LABELS);
  const [account, found, dishes, kids, saved, asking] = await Promise.all([
    accountOrGuest(),
    loadSearch(words, categories),
    loadDishes(dishWords(q)),
    loadTowerKids(signedIn),
    loadSavedIds(signedIn),
    loadDemandTerms(),
  ]);
  // One row per page: a kitchen found by its name and by a dish stands once, with the dish named.
  const dishOf: Record<string, string> = {};
  for (const d of dishes) dishOf[d.card.id] = d.dish;
  const known = new Set(found.map((c) => c.id));
  const cards = orderFeed([...found, ...dishes.map((d) => d.card).filter((c) => !known.has(c.id))], account?.profile.tower?.code ?? null);
  const back = withQuery("/search", { q: q || null });
  const n = cards.length;
  const results = n === 0 ? "0" : n <= 3 ? "1-3" : "4+";
  return (
    <>
      <TopBar title={t("searchTitle")} start={<BackLink href="/" label={tc("back")} />} />
      <main className="mx-auto max-w-lg space-y-4 px-4 pt-2 pb-32">
        {/* S9c H-4: "Tell neighbours what you need" from an empty category lands here, ready to type. */}
        {!q && one(sp.need) === "1" && (
          <p className="text-body text-ink-2" data-testid="need-hint">
            {t("needHint")}
          </p>
        )}
        <SearchBox q={q} asking={asking} open={!!q && n === 0} autoFocus={!q && one(sp.need) === "1"} />
        {q && <RememberSearch q={q} />}
        {q && n > 0 && (
          <>
            <p className="text-small text-ink-2" data-testid="search-count">
              {t("resultsN", { n })}
            </p>
            <FeedList cards={cards} kids={kids} saved={saved} back={back} testId="search-results" dishes={dishOf} />
          </>
        )}
        {q && n === 0 && (
          <section className="space-y-2" data-testid="search-none">
            {/* S9c A-2: the one way to ask; sends the words searched for (or kept through sign-in). */}
            <DemandBox back={back} text={(one(sp.ask) ?? q).slice(0, 80)} asked={one(sp.asked)} />
            <div className="text-center">
              <StartOwnLink />
            </div>
          </section>
        )}
        {q && one(sp.asked) === undefined && <TrackOnce event="search_done" props={{ results, voice: one(sp.v) === "1" }} drop={["v"]} />}
        {one(sp.asked) === "1" && <TrackOnce event="demand_sent" props={{}} drop={["asked"]} />}
      </main>
    </>
  );
}

export default withWords("app/(resident)/search/page", SearchPage);
