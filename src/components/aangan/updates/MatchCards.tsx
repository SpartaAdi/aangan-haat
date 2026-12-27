"use client";

import { UserCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";
import { answerMatch } from "@/app/(resident)/updates/actions";
import { KeepPairs } from "@/components/aangan/KeepPairs";
import { CLASS_CONSENT_VERSION } from "@/lib/consent/child-versions";
import { notify } from "@/lib/toast";

type Card = { student: string; host: string | null; class: string; child: string | null };

/**
 * S8 · "Yes, that's us": a host typed this account's (confirmed) mobile for a student. One card per student; only
 * the host's first name, class name and the child's first name. Yes links (same as the invite link); Not us hides it.
 * R3b: one question at a time, "1 of 2"; `after` = the questions that come once these are answered (My classes).
 */
export function MatchCards({ cards, after, more = 0 }: { cards: Card[]; after?: ReactNode; /** How many questions `after` holds. */ more?: number }) {
  const t = useTranslations("match");
  const tc = useTranslations("consentChild");
  const tn = useTranslations("day");
  const locale = useLocale() === "hi" ? "hi" : "en";
  const router = useRouter();
  const [ticked, setTicked] = useState<string[]>([]);
  const [needs, setNeeds] = useState<string | null>(null);
  const [hidden, setHidden] = useState<string[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const shown = cards.filter((c) => !hidden.includes(c.student));
  const c = shown[0];
  // "2 of 3": counted from the most there were on this visit, so an answer moves it on and never back.
  const left = shown.length + more;
  const [most, setMost] = useState(left);
  if (left > most) setMost(left);
  if (!c) return after ?? null;

  const answer = async (c: Card, yes: boolean) => {
    // S10: "Yes, that's us" needs the consent box first.
    const ok = ticked.includes(c.student);
    if (yes && !ok) return setNeeds(c.student);
    setNeeds(null);
    setBusy(c.student);
    const r = await answerMatch(c.student, yes, ok ? CLASS_CONSENT_VERSION : null, locale).catch(() => "failed" as const);
    setBusy(null);
    if (r === "consent") return setNeeds(c.student);
    if (r === "failed" || r === "busy") return void notify(t(r === "busy" ? "busy" : "failed"));
    setHidden((h) => [...h, c.student]);
    if (r === "linked") {
      void notify(t("linked", { class: c.class }));
      router.refresh();
    } else if (r === "not_us") void notify(t("notUsDone"));
  };

  const btn = "pressable inline-flex min-h-12 flex-1 items-center justify-center rounded-card px-4 text-body font-semibold";
  return (
    <ul data-testid="match-cards">
      <li key={c.student} className="rounded-card bg-surface p-4 shadow-card" data-testid="match-card">
        {most > 1 && <p className="mb-1 text-small font-semibold text-ink-2" data-testid="ask-of">{tn("of", { i: most - left + 1, n: most })}</p>}
        <p className="flex items-start gap-3 text-body-strong text-ink">
          <UserCheck className="mt-0.5 size-5 shrink-0 text-brand" aria-hidden />
          <span className="min-w-0 break-words" data-testid="match-text">
            {t("question", { host: c.host?.trim() || t("hostFallback"), child: c.child?.trim() || t("childFallback"), class: c.class })}
          </span>
        </p>
        <p className="mt-1 text-small text-ink-2">{t("why")}</p>
        <label className="mt-3 flex items-start gap-3 rounded-card border-[1.5px] border-field p-3" data-testid="match-consent">
          <input
            type="checkbox"
            checked={ticked.includes(c.student)}
            onChange={(e) => setTicked((x) => (e.target.checked ? [...x, c.student] : x.filter((s) => s !== c.student)))}
            className="mt-1 size-6 shrink-0 accent-brand"
            data-testid="match-consent-box"
          />
          <span className="min-w-0 text-body text-ink">
            <span className="break-words">
              <KeepPairs
                text={
                  c.child?.trim()
                    ? tc("boxClass", { child: c.child.trim(), host: c.host?.trim() || tc("theHost") })
                    : tc("boxClassNoName", { host: c.host?.trim() || tc("theHost") })
                }
              />
            </span>{" "}
            <a href="/privacy" target="_blank" rel="noopener" className="font-semibold text-brand underline underline-offset-4">{tc("privacy")}</a>
          </span>
        </label>
        {needs === c.student && <p role="alert" className="mt-2 text-body text-danger" data-testid="match-consent-needed">{tc("needed")}</p>}
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" disabled={busy === c.student} aria-busy={busy === c.student} onClick={() => void answer(c, true)} className={`${btn} bg-brand text-white`} data-testid="match-yes">
            {t("yes")}
          </button>
          <button type="button" disabled={busy === c.student} onClick={() => void answer(c, false)} className={`${btn} border-[1.5px] border-line bg-surface text-ink`} data-testid="match-no">
            {t("no")}
          </button>
        </div>
      </li>
    </ul>
  );
}
