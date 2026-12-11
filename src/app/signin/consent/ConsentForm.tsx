"use client";

import { Check } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition, type ReactNode } from "react";
import { Switch } from "@/components/aangan/Switch";
import { Button } from "@/components/ui/button";
import { setLocale } from "@/i18n/actions";
import { CONSENT_VERSION } from "@/lib/consent";
import { cn } from "@/lib/utils";
import { afterSignInStep, localAnswers } from "@/lib/onboarding/local";
import { saveConsent } from "../actions";

/** A real checkbox, drawn large. Unticked by default: the person must choose. */
function Tick({ id, checked, onChange, invalid, children }: { id: string; checked: boolean; onChange: (v: boolean) => void; invalid?: boolean; children: ReactNode }) {
  return (
    <div className={cn("flex items-start gap-3 rounded-card border-[1.5px] bg-surface p-4 shadow-card", invalid ? "border-danger" : checked ? "border-brand" : "border-transparent")}>
      <input id={id} type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} aria-invalid={invalid || undefined} className="peer sr-only" />
      <label
        htmlFor={id}
        aria-hidden
        className={cn(
          "pressable -m-2 grid size-11 shrink-0 cursor-pointer place-items-center rounded-chip peer-focus-visible:ring-3 peer-focus-visible:ring-brand",
        )}
      >
        <span className={cn("grid size-7 place-items-center rounded-chip border-[1.5px]", checked ? "border-brand bg-brand text-white" : "border-ink-3/50 bg-surface")}>
          {checked && <Check className="size-5" strokeWidth={3} />}
        </span>
      </label>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

export function ConsentForm() {
  const t = useTranslations("consent");
  const w = useTranslations(`consent.${CONSENT_VERSION}`);
  const locale = useLocale();
  const router = useRouter();
  const id = useId();
  const [adult, setAdult] = useState(false);
  const [terms, setTerms] = useState(false);
  const [alerts, setAlerts] = useState(false);
  const [tried, setTried] = useState(false);
  const [failed, setFailed] = useState(false);
  const [pending, start] = useTransition();

  const submit = () => {
    setTried(true);
    if (!adult || !terms) return;
    start(async () => {
      const res = await saveConsent({ adult, terms, alerts, local: localAnswers() });
      if (res.ok) {
        afterSignInStep(res.to);
        router.replace(res.to ?? "/");
      }
      else setFailed(true);
    });
  };

  const link = (href: string) =>
    function LegalLink(chunks: ReactNode) {
      return (
        <Link href={href} target="_blank" className="font-semibold text-brand underline underline-offset-4">
          {chunks}
        </Link>
      );
    };

  return (
    <div className="mt-6 space-y-3">
      <button
        type="button"
        className="pressable min-h-11 text-body font-semibold text-brand underline underline-offset-4"
        lang={locale === "hi" ? "en" : "hi"}
        onClick={() =>
          start(async () => {
            await setLocale(locale === "hi" ? "en" : "hi");
            router.refresh();
          })
        }
      >
        {t("readOther")}
      </button>

      <Tick id={`${id}-adult`} checked={adult} onChange={setAdult} invalid={tried && !adult}>
        <label htmlFor={`${id}-adult`} className="block cursor-pointer text-body font-semibold text-ink">
          {w("adultTitle")}
        </label>
        <p className="mt-0.5 text-small text-ink-2">{w("adultBody")}</p>
      </Tick>
      {tried && !adult && (
        <p role="alert" className="rounded-card bg-surface p-4 text-body text-danger shadow-card">
          {t("adultRequired")}
        </p>
      )}

      <Tick id={`${id}-terms`} checked={terms} onChange={setTerms} invalid={tried && !terms}>
        <label htmlFor={`${id}-terms`} className="block cursor-pointer text-body font-semibold text-ink">
          {w("termsTitle")}
        </label>
        <p className="mt-0.5 text-small text-ink-2">{w.rich("termsBody", { terms: link("/terms"), privacy: link("/privacy") })}</p>
      </Tick>
      {tried && !terms && (
        <p role="alert" className="text-small text-danger">
          {t("termsRequired")}
        </p>
      )}

      <div className="flex items-start gap-3 rounded-card bg-surface p-4 shadow-card">
        <div className="min-w-0 flex-1">
          <p id={`${id}-alerts-t`} className="text-body font-semibold text-ink">
            {w("alertsTitle")} <span className="text-small font-medium text-ink-3">· {t("optional")}</span>
          </p>
          <p id={`${id}-alerts-d`} className="mt-0.5 text-small text-ink-2">
            {w("alertsBody")}
          </p>
          <p className="mt-1 text-small font-semibold text-ink-3">{alerts ? t("on") : t("off")}</p>
        </div>
        <Switch checked={alerts} onChange={setAlerts} labelledBy={`${id}-alerts-t`} describedBy={`${id}-alerts-d`} />
      </div>
      <p className="text-small text-ink-3">{t("logged")}</p>
      <p data-testid="consent-contact-line" className="text-small text-ink-2">
        {t.rich("contactLine", {
          link: (chunks) => (
            <Link href="/contact" target="_blank" className="inline-flex min-h-11 items-center font-semibold text-brand underline underline-offset-4">
              {chunks}
            </Link>
          ),
        })}
      </p>

      {failed && (
        <p role="alert" className="text-small text-danger">
          {t("saveFailed")}
        </p>
      )}
      <div className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface px-4 pt-3">
        <div className="mx-auto max-w-lg">
          <Button onClick={submit} disabled={pending} aria-busy={pending}>
            {t("cta")}
          </Button>
          <p className="mt-2 text-center text-small text-ink-3">{t("reassure")}</p>
        </div>
      </div>
    </div>
  );
}
