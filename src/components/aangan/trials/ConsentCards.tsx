"use client";

import { ShieldCheck } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { KeepPairs } from "@/components/aangan/KeepPairs";
import { CLASS_CONSENT_VERSION } from "@/lib/consent/child-versions";
import { answerChildConsent } from "@/lib/trials/actions";

export type ConsentCard = { student: string; child: string | null; age_band: string; page: string; host: string | null };

/**
 * S10 · for children linked before the consent box existed: "Please confirm what we keep about {child}". One card per
 * child, once. Confirm / Not now are both logged (consent, child_data, child-5); Not now changes nothing else.
 * R3b: one at a time, "1 of 2".
 */
export function ConsentCards({ cards, locale, before = 0 }: { cards: ConsentCard[]; locale: "en" | "hi"; /** Questions that stood before these on this visit ("Is that you?"). */ before?: number }) {
  const t = useTranslations("day");
  const [done, setDone] = useState<string[]>([]);
  const [first] = useState(cards.length);
  const left = cards.filter((c) => !done.includes(c.student));
  const c = left[0];
  if (!c) return null;
  const n = before + Math.max(first, cards.length);
  return (
    <div data-testid="consent-cards">
      <Card key={c.student} c={c} locale={locale} of={n > 1 ? t("of", { i: n - left.length + 1, n }) : null} onDone={() => setDone((d) => [...d, c.student])} />
    </div>
  );
}

function Card({ c, locale, of, onDone }: { c: ConsentCard; locale: "en" | "hi"; of: string | null; onDone: () => void }) {
  const t = useTranslations("consentChild");
  const [ticked, setTicked] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const child = c.child ?? t("myChild");
  const host = c.host ?? t("theHost");
  const answer = (granted: boolean) =>
    start(async () => {
      setProblem(null);
      if (granted && !ticked) return setProblem(t("needed"));
      try {
        const r = await answerChildConsent(c.student, granted, CLASS_CONSENT_VERSION, locale);
        if (r.ok) onDone();
        else setProblem(t("cardFailed"));
      } catch {
        setProblem(t("cardFailed"));
      }
    });
  return (
    <section className="rounded-card bg-surface p-4 shadow-card" data-testid="consent-card">
      {of && <p className="mb-1 text-small font-semibold text-ink-2" data-testid="ask-of">{of}</p>}
      <h2 className="flex items-start gap-2 break-words font-display text-h2 text-ink">
        <ShieldCheck className="mt-1 size-6 shrink-0 text-brand" aria-hidden />
        {/* Own box, so a very long name wraps beside the icon (S13f). */}
        <span className="min-w-0">{t("cardTitle", { child })}</span>
      </h2>
      <p className="mt-1 break-words text-body text-ink-2">{t("cardBody", { host, child, page: c.page })}</p>
      <label className="mt-3 flex items-start gap-3 rounded-card border-[1.5px] border-field p-3">
        <input type="checkbox" checked={ticked} onChange={(e) => setTicked(e.target.checked)} className="mt-1 size-6 shrink-0 accent-brand" data-testid="consent-card-box" />
        <span className="min-w-0 text-body text-ink">
          <span className="break-words"><KeepPairs text={t("boxClass", { child, host })} /></span>{" "}
          <a href="/privacy" target="_blank" rel="noopener" className="font-semibold text-brand underline underline-offset-4">{t("privacy")}</a>
        </span>
      </label>
      {problem && <p role="alert" className="mt-2 text-body text-danger">{problem}</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" disabled={pending} aria-busy={pending} onClick={() => answer(true)} data-testid="consent-card-yes"
          className="pressable inline-flex min-h-12 flex-1 items-center justify-center rounded-card bg-brand px-5 text-body font-semibold text-white disabled:opacity-60">
          {t("cardYes")}
        </button>
        <button type="button" disabled={pending} onClick={() => answer(false)} data-testid="consent-card-not-now"
          className="pressable inline-flex min-h-12 items-center justify-center rounded-card border-[1.5px] border-line bg-surface px-5 text-body font-semibold text-ink disabled:opacity-60">
          {t("cardNotNow")}
        </button>
      </div>
    </section>
  );
}
