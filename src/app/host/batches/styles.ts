import "server-only";
import { getTranslations } from "next-intl/server";
import type { MyPage } from "@/lib/host/load";

/** Style chips for the batch form: the page's own "Other" category first, then the examples for its category. */
export async function batchStyles(page: Pick<MyPage, "category" | "category_other">): Promise<{ styles: string[]; fallback: string }> {
  const [t, tc] = await Promise.all([getTranslations("roster.styles"), getTranslations("hostCategories")]);
  const key = t.has(page.category as never) ? page.category : "other";
  // Keys only, labels live in messages/*.json. (t.raw is typed for leaf keys; these are groups.)
  const list = Object.values(t.raw(key as never) as Record<string, string>);
  const own = page.category === "other" ? (page.category_other ?? "").trim() : "";
  const fallback = own || (page.category === "other" ? "" : tc(page.category as never));
  return { styles: own ? [own, ...list.filter((s) => s !== own)] : list, fallback };
}
