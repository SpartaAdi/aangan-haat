"use client";

import { CheckCircle2, XCircle } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { useState, useTransition } from "react";
import { KeepPairs } from "@/components/aangan/KeepPairs";
import { Button } from "@/components/ui/button";
import { CLASS_CONSENT_VERSION } from "@/lib/consent/child-versions";
import type { InviteOutcome } from "@/lib/roster/invite";
import { acceptInvite } from "../actions";

/** One explicit tap links the account (a link preview or prefetch can never confirm on her behalf). */
export function JoinFlow({ token, host, done = false }: { token: string; host: string | null; done?: boolean }) {
  const t = useTranslations("join");
  const tc = useTranslations("consentChild");
  const locale = useLocale() === "hi" ? "hi" : "en";
  const [pending, start] = useTransition();
  const [out, setOut] = useState<InviteOutcome | null>(null);
  const [consent, setConsent] = useState(false);

  if (out === "linked" || done)
    return (
      <section className="rounded-card bg-surface p-5 shadow-card" data-testid="join-linked" aria-live="polite">
        <p className="flex items-center gap-2 font-display text-h2 text-success-ink">
          <CheckCircle2 className="size-6 shrink-0" aria-hidden />
          {t("linkedTitle")}
        </p>
        <p className="mt-1 text-body text-ink-2">{t("linkedBody")}</p>
        <Button asChild className="mt-4">
          <Link href="/activities" prefetch={false}>{t("goActivities")}</Link>
        </Button>
      </section>
    );

  if (out === "mismatch")
    return (
      <section className="rounded-card bg-surface p-5 shadow-card" data-testid="join-mismatch" aria-live="polite">
        <p className="flex items-center gap-2 font-display text-h2 text-ink">
          <XCircle className="size-6 shrink-0 text-warn" aria-hidden />
          {t("mismatchTitle")}
        </p>
        <p className="mt-1 text-body text-ink-2">{host ? t("mismatchBody", { host }) : t("mismatchNoHost")}</p>
      </section>
    );

  if (out === "no_phone")
    return (
      <section className="rounded-card bg-surface p-5 shadow-card" data-testid="join-no-phone" aria-live="polite">
        <p className="font-display text-h2 text-ink">{t("noPhoneTitle")}</p>
        <p className="mt-1 text-body text-ink-2">{t("noPhoneBody")}</p>
        <Button asChild className="mt-4">
          <a href={`/join/${token}/mobile`}>{t("addMobile")}</a>
        </Button>
      </section>
    );

  return (
    <>
      {/* S10: the consent box before linking (child-5). Nothing links without it. */}
      <label className="flex items-start gap-3 rounded-card border-[1.5px] border-ink-3/30 bg-surface p-3" data-testid="join-consent">
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1 size-6 shrink-0 accent-brand" data-testid="join-consent-box" />
        <span className="min-w-0 text-body text-ink">
          <span className="break-words"><KeepPairs text={tc("boxClassNoName", { host: host ?? tc("theHost") })} /></span>{" "}
          <a href="/privacy" target="_blank" rel="noopener" className="font-semibold text-brand underline underline-offset-4">{tc("privacy")}</a>
        </span>
      </label>
      {out === "consent" && (
        <p role="alert" className="text-body text-danger" data-testid="join-consent-needed">{tc("needed")}</p>
      )}
      {out && out !== "consent" && (
        <p role="alert" className="rounded-card bg-surface p-4 text-body text-danger shadow-card" data-testid="join-problem">
          {t(`state.${out === "busy" || out === "paused" || out === "used" || out === "expired" || out === "revoked" || out === "locked" || out === "invalid" ? out : "failed"}`)}
        </p>
      )}
      <Button type="button" disabled={pending} aria-busy={pending} data-testid="join-confirm" onClick={() => start(async () => setOut(consent ? await acceptInvite(token, CLASS_CONSENT_VERSION, locale) : "consent"))}>
        {pending ? t("confirming") : t("confirm")}
      </Button>
      <p className="text-small text-ink-3">{t("reassure")}</p>
    </>
  );
}
