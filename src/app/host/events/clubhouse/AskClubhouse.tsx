"use client";

import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { CopyShare } from "@/app/host/food/CopyShare";
import { BLANK, clubhouseLines, joinLines, swapLines, type ClubhouseAsk, type ClubhouseWords } from "@/lib/events/clubhouse";

const LANGS = ["en", "hi"] as const;
type Lang = (typeof LANGS)[number];

/**
 * S13d2 · ask the society office for the clubhouse. Everything she types lives on this screen only: no form, no
 * address, no save. Leave the screen and it's gone. She sends the message herself, to a chat she picks.
 * `children` = the fields, drawn on the server (page.tsx) so the phone downloads less; this reads what they hold.
 */
export function AskClubhouse({ start, words, me, lang: first, max, children }: { start: ClubhouseAsk; words: Record<Lang, ClubhouseWords>; me: string; lang: Lang; max: number; children: ReactNode }) {
  const t = useTranslations("clubhouse");
  const tl = useTranslations("posterScreen");
  const id = useId();
  const fields = useRef<HTMLDivElement>(null);
  const [now, setNow] = useState({ ask: start, lang: first, text: joinLines(clubhouseLines(start, words[first], me, first)) });

  /** The fields as they are now → only the lines that changed, so her own words in the message stay. */
  const read = (to?: Lang) => {
    const ask = { ...start };
    for (const i of fields.current!.querySelectorAll("input")) {
      if (i.inputMode === "numeric" && /\D/.test(i.value)) i.value = i.value.replace(/\D/g, "");
      ask[i.name as Exclude<keyof ClubhouseAsk, "camp">] = i.value;
    }
    if (ask.date !== start.date) ask.camp = false; // her camp's last day goes with its own first day
    setNow((was) => {
      const lang = to ?? was.lang;
      return { ask, lang, text: swapLines(was.text, clubhouseLines(was.ask, words[was.lang], me, was.lang), clubhouseLines(ask, words[lang], me, lang)) };
    });
  };
  // Once: what she typed before this script arrived.
  useEffect(() => void fields.current!.dispatchEvent(new Event("input", { bubbles: true })), []);

  return (
    <div className="space-y-6">
      <div ref={fields} onInput={() => read()} className="space-y-4">{children}</div>
      <section className="space-y-3">
        <h2 id={id} className="font-display text-h2 text-ink">{t("message")}</h2>
        <div role="radiogroup" aria-label={t("language")} className="flex gap-2">
          {LANGS.map((l) => (
            <button
              key={l}
              type="button"
              role="radio"
              aria-checked={now.lang === l}
              onClick={() => read(l)}
              lang={l}
              className="pressable inline-flex min-h-11 items-center rounded-chip border-[1.5px] border-ink-3/40 bg-surface px-3 py-1 text-body text-ink aria-checked:border-brand aria-checked:bg-brand-tint aria-checked:font-semibold aria-checked:text-brand"
              data-testid={`ask-${l}`}
            >
              {tl(l === "en" ? "langEn" : "langHi")}
            </button>
          ))}
        </div>
        <textarea
          aria-labelledby={id}
          rows={10}
          maxLength={max}
          value={now.text}
          onChange={(e) => setNow({ ...now, text: e.target.value })}
          className="block w-full rounded-chip border-[1.5px] border-ink-3/40 bg-surface px-3 py-2 text-body text-ink outline-none focus:border-brand"
          lang={now.lang}
          data-testid="ask-text"
        />
        {now.text.includes(BLANK) && <p className="text-small font-semibold text-warn-ink" data-testid="ask-blanks">{t("blanks")}</p>}
        <p className="break-words rounded-card bg-warn/10 p-3 text-body font-semibold text-ink" data-testid="ask-rule">{t("notBooking")}</p>
        <CopyShare key={now.text} text={now.text} testId="ask" />
      </section>
    </div>
  );
}
