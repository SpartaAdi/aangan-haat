import "server-only";
import type { ReactNode } from "react";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages } from "next-intl/server";
import LIST from "./words.gen.json";
import { pickWords, type WordTree } from "./pick";

/**
 * F3 · A27 · Send only the words a screen needs.
 *
 * Until 2 Jan 2027 the phone got every sentence of the app with every screen (59 KB in English, 71 KB in Hindi,
 * compressed). Now every page and layout hands its on-phone parts only the word groups they name, from
 * `words.gen.json` (written by `node scripts/words/scan.mjs --write`, which reads the code).
 *
 * - A page: `export default withWords("app/…/page", Page)`. Its parts read their words from here, not from the layout.
 * - A layout: the same. Its list also holds the words of the error, not-found and loading screens drawn inside it.
 * - Words written on the server (`getTranslations`) are not touched: they were never sent as a list.
 *
 * A forgotten sentence shows as a raw key ("discover.title"). Held by: tests/unit/words.test.ts (the list is fresh,
 * every page and layout is wrapped with its own key) and every phone test (a "MISSING_MESSAGE" in the browser fails it).
 */
export type Screen = keyof typeof LIST;

/** Picked once per language and screen: the lists and the words are fixed for a build. */
const picked = new Map<string, WordTree>();

export async function Words({ screen, children }: { screen: Screen; children: ReactNode }) {
  const locale = await getLocale();
  const key = `${locale}|${screen}`;
  let words = process.env.NODE_ENV === "production" ? picked.get(key) : undefined;
  if (!words) {
    words = pickWords((await getMessages()) as WordTree, LIST[screen]);
    picked.set(key, words);
  }
  return <NextIntlClientProvider messages={words}>{children}</NextIntlClientProvider>;
}

/** Wraps a page or layout so that its on-phone parts get their own words. `screen` is the file's own place under src/. */
export function withWords<P extends object>(screen: Screen, part: (props: P) => ReactNode | Promise<ReactNode | void>) {
  // A page that only sends the visitor on (redirect) returns nothing; React accepts that, its types don't.
  const Part = part as (props: P) => ReactNode;
  return async function WithWords(props: P) {
    return (
      <Words screen={screen}>
        <Part {...props} />
      </Words>
    );
  };
}
