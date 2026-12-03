"use client";

import { CheckCircle2, XCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import type { InviteOutcome } from "@/lib/roster/invite";
import { acceptInvite } from "../actions";

/** One explicit tap links the account (a link preview or prefetch can never confirm on her behalf). */
export function JoinFlow({ token, host, done = false }: { token: string; host: string | null; done?: boolean }) {
  const t = useTranslations("join");
  const [pending, start] = useTransition();
  const [out, setOut] = useState<InviteOutcome | null>(null);

  if (out === "linked" || done)
    return (
      <section className="rounded-card bg-surface p-5 shadow-card" data-testid="join-linked" aria-live="polite">
        <p className="flex items-center gap-2 font-display text-h2 text-success">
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
      {out && (
        <p role="alert" className="rounded-card bg-surface p-4 text-body text-danger shadow-card" data-testid="join-problem">
          {t(`state.${out === "busy" || out === "paused" || out === "used" || out === "expired" || out === "revoked" || out === "locked" || out === "invalid" ? out : "failed"}`)}
        </p>
      )}
      <Button type="button" disabled={pending} aria-busy={pending} data-testid="join-confirm" onClick={() => start(async () => setOut(await acceptInvite(token)))}>
        {pending ? t("confirming") : t("confirm")}
      </Button>
      <p className="text-small text-ink-3">{t("reassure")}</p>
    </>
  );
}
