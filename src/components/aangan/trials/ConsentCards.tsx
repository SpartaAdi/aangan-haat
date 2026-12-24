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
 */
export function ConsentCards({ cards, locale }: { cards: ConsentCard[]; locale: "en" | "hi" }) {
  const [left, setLeft] = useState(cards);
  if (!left.length) return null;
  return (
    <div className="space-y-2" data-testid="consent-cards">
      {left.map((c) => (
        <Card key={c.student} c={c} locale={locale} onDone={() => setLeft((l) => l.filter((x) => x.student !== c.student))} />
      ))}
    </div>
  );
}

function Card({ c, locale, onDone }: { c: ConsentCard; locale: "en" | "hi"; onDone: () => void }) {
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
      <h2 className="flex items-start gap-2 break-words font-display text-h2 text-ink">
        <ShieldCheck className="mt-1 size-6 shrink-0 text-brand" aria-hidden />
        {/* Own box, so a very long name wraps beside the icon (S13f). */}
        <span className="min-w-0">{t("cardTitle", { child })}</span>
      </h2>
      <p className="mt-1 break-words text-body text-ink-2">{t("cardBody", { host, child, page: c.page })}</p>
      <label className="mt-3 flex items-start gap-3 rounded-card border-[1.5px] border-ink-3/30 p-3">
        <input type="checkbox" checked={ticked} onChange={(e) => setTicked(e.target.checked)} className="mt-1 size-6 shrink-0 accent-brand" data-testid="consent-card-box" />
        <span className="min-w-0 text-body text-ink">
          <span className="break-words"><KeepPairs text={t("boxClass", { child, host })} /></span>{" "}
          <a href="/privacy" target="_blank" rel="noopener" className="font-semibold text-brand underline underline-offset-4">{t("privacy")}</a>
        </span>
      </label>
      {problem && <p role="alert" className="mt-2 text-body text-danger">{problem}</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" disabled={pending} aria-busy={pending} onClick={() => answer(true)} data-testid="consent-card-yes"
          className="pressable inline-flex min-h-12 flex-1 items-center justify-center rounded-card bg-brand px-5 text-body font-semibold text-white shadow-card disabled:opacity-60">
          {t("cardYes")}
        </button>
        <button type="button" disabled={pending} onClick={() => answer(false)} data-testid="consent-card-not-now"
          className="pressable inline-flex min-h-12 items-center justify-center rounded-card border-[1.5px] border-ink-3/40 px-5 text-body font-semibold text-ink disabled:opacity-60">
          {t("cardNotNow")}
        </button>
      </div>
    </section>
  );
}
