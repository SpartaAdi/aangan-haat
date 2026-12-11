"use client";

import { UserCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { answerMatch } from "@/app/(resident)/updates/actions";
import { notify } from "@/lib/toast";

type Card = { student: string; host: string | null; class: string; child: string | null };

/**
 * S8 · "Yes, that's us": a host typed this account's (confirmed) mobile for a student. One card per student; only
 * the host's first name, class name and the child's first name. Yes links (same as the invite link); Not us hides it.
 */
export function MatchCards({ cards }: { cards: Card[] }) {
  const t = useTranslations("match");
  const router = useRouter();
  const [hidden, setHidden] = useState<string[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const shown = cards.filter((c) => !hidden.includes(c.student));
  if (!shown.length) return null;

  const answer = async (c: Card, yes: boolean) => {
    setBusy(c.student);
    const r = await answerMatch(c.student, yes).catch(() => "failed" as const);
    setBusy(null);
    if (r === "failed" || r === "busy") return void notify(t(r === "busy" ? "busy" : "failed"));
    setHidden((h) => [...h, c.student]);
    if (r === "linked") {
      void notify(t("linked", { class: c.class }));
      router.refresh();
    } else if (r === "not_us") void notify(t("notUsDone"));
  };

  const btn = "pressable inline-flex min-h-12 flex-1 items-center justify-center rounded-card px-4 text-body font-semibold";
  return (
    <ul className="space-y-3" data-testid="match-cards">
      {shown.map((c) => (
        <li key={c.student} className="rounded-card bg-surface p-4 shadow-card" data-testid="match-card">
          <p className="flex items-start gap-3 text-body-strong text-ink">
            <UserCheck className="mt-0.5 size-5 shrink-0 text-brand" aria-hidden />
            <span className="min-w-0 break-words" data-testid="match-text">
              {t("question", { host: c.host?.trim() || t("hostFallback"), child: c.child?.trim() || t("childFallback"), class: c.class })}
            </span>
          </p>
          <p className="mt-1 text-small text-ink-3">{t("why")}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" disabled={busy === c.student} aria-busy={busy === c.student} onClick={() => void answer(c, true)} className={`${btn} bg-brand text-white`} data-testid="match-yes">
              {t("yes")}
            </button>
            <button type="button" disabled={busy === c.student} onClick={() => void answer(c, false)} className={`${btn} border-[1.5px] border-ink-3/40 text-ink`} data-testid="match-no">
              {t("no")}
            </button>
          </div>
        </li>
      ))}
    </ul>
  );
}
