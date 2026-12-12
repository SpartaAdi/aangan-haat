import { getTranslations } from "next-intl/server";
import { FeedList } from "./FeedList";
import type { LiveCard } from "@/lib/discovery/feed";

/**
 * S9 Part B · "Trending this week" for the chip in view (server-rendered, 0 KB of JS). One short list per category the
 * server returned: ≥ 4 live pages there and ≤ 3 pages whose saves + new students grew over last week. No numbers, no
 * rank, no "best": the heading and the normal cards only.
 */
export async function Trending({
  trending,
  cards,
  kids,
  saved,
  back,
}: {
  trending: Record<string, string[]>;
  cards: LiveCard[];
  kids: Record<string, number>;
  saved: Set<string>;
  back: string;
}) {
  const byId = new Map(cards.map((c) => [c.id, c]));
  const groups = Object.entries(trending)
    .map(([cat, ids]) => [cat, ids.slice(0, 3).map((id) => byId.get(id)).filter((c): c is LiveCard => !!c && c.category === cat)] as const)
    .filter(([, list]) => list.length > 0);
  if (!groups.length) return null;
  const [t, tcat] = await Promise.all([getTranslations("discover"), getTranslations("hostCategories")]);
  return (
    <>
      {groups.map(([cat, list]) => (
        <section key={cat} aria-labelledby={`tr-${cat}`} data-testid={`trending-${cat}`} className="space-y-3">
          <h2 id={`tr-${cat}`} className="font-display text-h2 text-ink">
            {t("trending", { category: tcat.has(cat as never) ? tcat(cat as never) : cat })}
          </h2>
          <FeedList cards={list} kids={kids} saved={saved} back={back} testId={`trending-list-${cat}`} anchors={false} />
        </section>
      ))}
    </>
  );
}
