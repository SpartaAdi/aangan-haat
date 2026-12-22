"use client";

import { Check, Copy, MessageCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useId, useState } from "react";
import { whatsappMessaging } from "@/lib/adapters/messaging";
import { copyText } from "@/lib/clipboard";
import { DISCOUNT_MAX, OFFER_MAX, offerText, type OfferPeople } from "@/lib/families/rules";

const field = "block w-full rounded-chip border-[1.5px] border-ink-3/40 bg-surface px-3 py-2 text-body text-ink outline-none focus:border-brand";
const label = "block break-words text-body-strong text-ink";
const GROUPS = ["class", "left"] as const;

/** The whole offer lives here, on the phone: leave the screen and it's gone (Q3). */
export function OfferText({ people, page, me }: { people: OfferPeople; page: string; me: string }) {
  const t = useTranslations("campaign");
  const tm = useTranslations("message");
  const tr = useTranslations("roster");
  const ids = useId();
  const [to, setTo] = useState<(typeof GROUPS)[number]>(people.class.length > 0 || people.left.length === 0 ? "class" : "left");
  const [texts, setTexts] = useState({ class: t("tpl.class", { page }), left: t("tpl.left", { page }) });
  const [discount, setDiscount] = useState("");
  const [copied, setCopied] = useState("");
  const [opened, setOpened] = useState<string[]>([]);
  const message = offerText({ text: texts[to], discount, stop: t("stop"), me });
  const ready = texts[to].trim().length > 0;

  return (
    <>
      <div role="radiogroup" aria-labelledby={`${ids}-who`} className="space-y-2">
        <p id={`${ids}-who`} className={label}>{t("who")}</p>
        <div className="flex flex-wrap gap-2">
          {GROUPS.map((g) => (
            <button
              key={g}
              type="button"
              role="radio"
              aria-checked={to === g}
              onClick={() => setTo(g)}
              className={`pressable inline-flex min-h-11 items-center rounded-chip border-[1.5px] px-3 py-1 text-left text-body ${to === g ? "border-brand bg-brand-tint font-semibold text-brand" : "border-ink-3/40 bg-surface text-ink"}`}
              data-testid={`to-${g}`}
            >
              {t(g === "class" ? "toClass" : "toLeft", { n: people[g].length })}
            </button>
          ))}
        </div>
      </div>
      {people[to].length === 0 ? (
        <section className="space-y-3 rounded-card bg-surface p-5 text-center shadow-card" data-testid="offer-nobody">
          <h2 className="font-display text-h2 text-ink">{t("none")}</h2>
          <p className="text-body text-ink-2">{t("leftOut")}</p>
          <Link href="/host/families" prefetch={false} className="pressable inline-flex min-h-12 items-center rounded-card bg-brand px-4 text-body font-semibold text-white">{t("seeFamilies")}</Link>
        </section>
      ) : (
        <>
          <div className="space-y-1">
            <label htmlFor={`${ids}-text`} className={label}>{t("text")}</label>
            <textarea id={`${ids}-text`} rows={5} maxLength={OFFER_MAX} value={texts[to]} onChange={(e) => setTexts({ ...texts, [to]: e.target.value })} className={field} data-testid="offer-text" />
          </div>
          <div className="space-y-1">
            <label htmlFor={`${ids}-off`} className={label}>{t("discount")}</label>
            <input id={`${ids}-off`} type="text" maxLength={DISCOUNT_MAX} placeholder={t("discountHint")} value={discount} onChange={(e) => setDiscount(e.target.value)} className={`${field} min-h-[52px]`} data-testid="offer-discount" />
          </div>
          <section className="space-y-2">
            <h2 className={label}>{t("preview")}</h2>
            <p className="whitespace-pre-line break-words rounded-chip bg-chip-neutral p-3 text-body text-ink" data-testid="offer-preview">{message}</p>
            <button
              type="button"
              disabled={!ready}
              onClick={() => void copyText(message).then((ok) => setCopied(ok ? message : ""))}
              className="pressable inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-card border-[1.5px] border-brand bg-surface px-4 text-body font-semibold text-brand disabled:opacity-60"
              data-testid="offer-copy"
            >
              {copied === message ? <Check className="size-5 shrink-0" aria-hidden /> : <Copy className="size-5 shrink-0" aria-hidden />}
              {tm(copied === message ? "copied" : "copy")}
            </button>
            <p className="text-small text-ink-2">{t("notSaved")}</p>
          </section>
          <section className="space-y-2">
            <h2 className={label}>{t("shareTitle")}</h2>
            <p className="text-body text-ink" data-testid="offer-rule">{t("rule")}</p>
            <p className="text-small text-ink-2">{t("leftOut")}</p>
            <ul className="divide-y divide-line rounded-card bg-surface px-4 shadow-card">
              {people[to].map((p) => {
                const name = p.children?.join(", ") || p.parent || tr("nameMissing");
                return (
                  <li key={p.id} className="flex items-center gap-3 py-2" data-testid="offer-person">
                    <span className="min-w-0 flex-1">
                      <span className="block break-words text-body font-semibold text-ink">{name}</span>
                      {p.parent && p.parent !== name && <span className="block break-words text-small text-ink-2">{p.parent}</span>}
                      {opened.includes(p.id) && <span className="block text-small text-ink-2" data-testid="offer-opened">{t("opened")}</span>}
                    </span>
                    {ready && (
                      <a
                        href={whatsappMessaging.whatsappLink(message, p.phone)}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => setOpened((o) => (o.includes(p.id) ? o : [...o, p.id]))}
                        aria-label={t("shareTo", { name })}
                        className="pressable inline-flex min-h-11 shrink-0 items-center gap-2 rounded-card bg-whatsapp px-3 text-body font-semibold text-white"
                        data-testid="offer-share"
                      >
                        <MessageCircle className="size-5 shrink-0" aria-hidden />
                        {t("share")}
                      </a>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        </>
      )}
    </>
  );
}
