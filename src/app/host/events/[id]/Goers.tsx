"use client";

import { Check, Copy, MessageCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { whatsappMessaging } from "@/lib/adapters/messaging";
import { copyText } from "@/lib/clipboard";
import { MESSAGE_MAX, type EventMessage, type Goer } from "@/lib/events/rules";

/**
 * S13d1 · the ready message (hers to change) and who's coming, one WhatsApp button each. The text lives only on this
 * screen: Aangan sends nothing and keeps nothing she types, her flat included.
 */
export function Goers({ goers, texts, first }: { goers: (Goer & { line?: string })[]; texts: { kind: EventMessage; text: string }[]; first?: EventMessage }) {
  const t = useTranslations("events");
  const tm = useTranslations("message");
  const tc = useTranslations("campaign");
  const te = useTranslations("event");
  const tr = useTranslations("roster");
  const tl = useTranslations("listing");
  const id = useId();
  const [kind, setKind] = useState(texts.find((x) => x.kind === first)?.kind ?? texts[0]?.kind);
  const [mine, setMine] = useState<Partial<Record<EventMessage, string>>>({});
  const [copied, setCopied] = useState("");
  const [opened, setOpened] = useState<string[]>([]);
  const text = kind ? (mine[kind] ?? texts.find((x) => x.kind === kind)?.text ?? "") : "";
  return (
    <>
      {kind && (
        <section id="message" className="scroll-mt-20 space-y-2" data-testid="event-message">
          <h2 id={`${id}-h`} className="font-display text-h2 text-ink">{t("message")}</h2>
          {texts.length > 1 && (
            <div role="radiogroup" aria-labelledby={`${id}-h`} className="flex flex-wrap gap-2">
              {texts.map((x) => (
                <button
                  key={x.kind}
                  type="button"
                  role="radio"
                  aria-checked={kind === x.kind}
                  onClick={() => setKind(x.kind)}
                  className={`pressable inline-flex min-h-11 items-center rounded-chip border-[1.5px] px-3 py-1 text-left text-body ${kind === x.kind ? "border-brand bg-brand-tint font-semibold text-brand" : "border-ink-3/40 bg-surface text-ink"}`}
                  data-testid={`msg-${x.kind}`}
                >
                  {t(`msg.${x.kind}`)}
                </button>
              ))}
            </div>
          )}
          <textarea
            aria-labelledby={`${id}-h`}
            rows={6}
            maxLength={MESSAGE_MAX}
            value={text}
            onChange={(e) => setMine({ ...mine, [kind]: e.target.value })}
            className="block w-full rounded-chip border-[1.5px] border-ink-3/40 bg-surface px-3 py-2 text-body text-ink outline-none focus:border-brand"
            data-testid="event-text"
          />
          {text.includes("___") && <p className="text-small font-semibold text-warn-ink" data-testid="fill-flat">{t("fillFlat")}</p>}
          <button
            type="button"
            disabled={!text.trim()}
            onClick={() => void copyText(text).then((ok) => setCopied(ok ? text : ""))}
            className="pressable inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-card border-[1.5px] border-brand bg-surface px-4 text-body font-semibold text-brand disabled:opacity-60"
            data-testid="event-copy"
          >
            {copied && copied === text ? <Check className="size-5 shrink-0" aria-hidden /> : <Copy className="size-5 shrink-0" aria-hidden />}
            {tm(copied && copied === text ? "copied" : "copy")}
          </button>
          <p className="text-small text-ink-2">{t("messageNote")}</p>
        </section>
      )}
      <section className="space-y-2">
        <h2 className="font-display text-h2 text-ink">{t("whoGoing")}</h2>
        {goers.length === 0 ? (
          <p className="rounded-card bg-surface p-4 text-body text-ink-2 shadow-card" data-testid="goers-none">{t("nobody")}</p>
        ) : (
          <ul className="divide-y divide-line rounded-card bg-surface px-4 shadow-card">
            {goers.map((g, i) => {
              const name = g.name ?? tr("nameMissing");
              const key = `${i}-${g.phone ?? ""}`;
              return (
                <li key={key} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-3" data-testid="goer">
                  <span className="min-w-[8rem] flex-1">
                    <span className="block break-words text-body font-semibold text-ink">{name}</span>
                    <span className="block break-words text-small text-ink-2">{[g.tower && tl("tower", { code: g.tower }), te("people", { adults: g.adults, children: g.children })].filter(Boolean).join(" · ")}</span>
                    {g.line && <span className="block break-words text-small text-ink-2" data-testid="goer-entries">{g.line}</span>}
                    {opened.includes(key) && <span className="block text-small text-ink-2">{tc("opened")}</span>}
                  </span>
                  {g.phone && (
                    <a
                      href={whatsappMessaging.whatsappLink(text, g.phone)}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => setOpened((o) => (o.includes(key) ? o : [...o, key]))}
                      aria-label={tc("shareTo", { name })}
                      className="pressable inline-flex min-h-11 shrink-0 items-center gap-2 rounded-card bg-whatsapp px-3 text-body font-semibold text-white"
                      data-testid="goer-wa"
                    >
                      <MessageCircle className="size-5 shrink-0" aria-hidden />
                      {t("whatsapp")}
                    </a>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </>
  );
}
