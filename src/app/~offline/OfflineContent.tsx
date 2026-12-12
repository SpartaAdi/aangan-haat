"use client";

import { WifiOff } from "lucide-react";
import { useEffect, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { LOCALE_COOKIE, resolveLocale, type Locale } from "@/i18n/config";

const noopSubscribe = () => () => {};
const readCookieLocale = (): Locale => {
  const match = document.cookie.match(new RegExp(`(?:^|; )${LOCALE_COOKIE}=([^;]+)`));
  return resolveLocale(match?.[1]);
};

/**
 * The offline page is cached once, so it can't be rendered per language on the server.
 * It reads the language cookie in the browser and picks the right words itself.
 */
type Words = { title: string; body: string; retry: string };

export function OfflineContent({ words }: { words: Record<Locale, Words> }) {
  const locale = useSyncExternalStore(noopSubscribe, readCookieLocale, () => "en" as Locale);
  useEffect(() => {
    document.documentElement.lang = locale;
    // Bigger text too (S7b audit): the cached page can't get it from the server. Cookie = TEXT_SIZE_COOKIE in
    // lib/auth/flow (not imported: that module isn't meant for the browser).
    if (/(?:^|; )aangan_text=large(?:;|$)/.test(document.cookie)) document.documentElement.dataset.text = "large";
  }, [locale]);
  const t = words[locale];

  return (
    <main className="mx-auto grid min-h-dvh max-w-lg place-items-center px-4">
      <div className="w-full rounded-card bg-surface p-6 text-center shadow-card">
        <div aria-hidden className="mx-auto grid size-16 place-items-center rounded-pill bg-brand-tint text-brand">
          <WifiOff className="size-8" />
        </div>
        <h1 className="mt-4 font-display text-h1 text-ink">{t.title}</h1>
        <p className="mt-2 text-body text-ink-2">{t.body}</p>
        <Button className="mt-6" onClick={() => window.location.reload()}>
          {t.retry}
        </Button>
      </div>
    </main>
  );
}
