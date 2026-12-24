"use client";

import { useSyncExternalStore } from "react";
import en from "@messages/en.json";
import hi from "@messages/hi.json";
import "./globals.css";

const words = { en: en.problemScreen, hi: hi.problemScreen };
const never = () => () => {};

/** The last net: even the app's frame didn't come up. It has no language from the server, so it reads the cookie. */
export default function GlobalError() {
  const hindi = useSyncExternalStore(never, () => /(?:^|; )NEXT_LOCALE=hi(?:;|$)/.test(document.cookie), () => false);
  const t = words[hindi ? "hi" : "en"];
  return (
    <html lang={hindi ? "hi" : "en"}>
      <body>
        <title>{t.title}</title>
        <main className="mx-auto flex min-h-svh max-w-sm flex-col justify-center px-4 text-center" data-testid="error-screen">
          <h1 className="font-display text-h1 text-ink">{t.title}</h1>
          <p className="mt-2 text-body text-ink-2">{t.body}</p>
          <button type="button" onClick={() => window.location.reload()} className="pressable mt-6 min-h-13 w-full rounded-card bg-brand px-5 text-body font-semibold text-white" data-testid="error-retry">
            {t.retry}
          </button>
        </main>
      </body>
    </html>
  );
}
