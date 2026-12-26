"use client";

import { Check } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, useSyncExternalStore, useTransition, type FormEvent, type ReactNode } from "react";
import { KeepPairs } from "@/components/aangan/KeepPairs";
import { Switch } from "@/components/aangan/Switch";
import { Button } from "@/components/ui/button";
import { setLocale } from "@/i18n/actions";
import { CONSENT_VERSION } from "@/lib/consent";
import { cn } from "@/lib/utils";
import { afterSignInStep, loadHostDraft, loadResident, localAnswers, saveResident } from "@/lib/onboarding/local";
import { goesByItself, onKept, peekTrial, sendNow } from "@/lib/trials/kept";
import { BLOCKS, isTower, towersInBlock, type Block } from "@/lib/society";
import { postSignUp, saveSignUp } from "./actions";

const field =
  "mt-2 min-h-13 w-full rounded-chip border-[1.5px] border-field bg-surface px-3 text-body text-ink outline-none focus:border-brand aria-invalid:border-danger";

/**
 * A real checkbox, drawn large. Unticked by default: the person must choose. The browser itself holds the tick (CSS
 * draws it), so a tick made before the page's scripts have loaded shows at once and stays.
 */
function Tick({ id, name, onChange, invalid, children }: { id: string; name: string; onChange: () => void; invalid?: boolean; children: ReactNode }) {
  return (
    <div className={cn("relative flex items-start gap-3 rounded-card border-[1.5px] bg-surface p-4", invalid ? "border-danger" : "border-transparent has-checked:border-brand")}>
      {/* autoComplete off: a browser that puts form answers back after a reload must not tick a choice by itself. */}
      <input id={id} name={name} value="yes" type="checkbox" required autoComplete="off" onChange={onChange} aria-invalid={invalid || undefined} className="peer sr-only" />
      <label
        htmlFor={id}
        aria-hidden
        className="pressable group -m-2 grid size-11 shrink-0 cursor-pointer place-items-center rounded-chip peer-focus-visible:ring-3 peer-focus-visible:ring-brand peer-checked:[&>span]:border-brand peer-checked:[&>span]:bg-brand peer-checked:[&_svg]:opacity-100"
      >
        <span className="grid size-7 place-items-center rounded-chip border-[1.5px] border-field bg-surface text-white">
          <Check className="size-5 opacity-0" strokeWidth={3} />
        </span>
      </label>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

type Missing = { first?: "needFirst" | "number"; adult?: boolean; terms?: boolean };

/**
 * R3a · the last screen of a new account: name, optional tower, and the choices of the consent screen, word for word as
 * they were on their own screen, unticked and in the same order. One button. Someone who already has a name gets only
 * the choices (`name` = null).
 *
 * The boxes belong to the browser, not to React: whatever was typed or ticked before the scripts came stays, and is
 * read from the form itself. Before that moment the button posts the form (postSignUp).
 *
 * R3a: when this button also sends the trial request that waits on the phone, it says so (Aditya, 26 Dec 2026). The
 * button's words stand outside the recorded wording of the choices.
 */
export function SignUpForm({ name, sends = false }: { name: { first: string; last: string } | null; /** R3a: a trial request may be waiting, and nothing else is missing. The phone says whether it really is. */ sends?: boolean }) {
  const t = useTranslations("consent");
  const tn = useTranslations("name");
  const tt = useTranslations("tower");
  const w = useTranslations(`consent.${CONSENT_VERSION}`);
  const locale = useLocale();
  const router = useRouter();
  const id = useId();
  const box = useRef<HTMLFormElement>(null);
  const [alerts, setAlerts] = useState(false);
  const [missing, setMissing] = useState<Missing>({});
  const [failed, setFailed] = useState(false);
  const [pending, start] = useTransition();
  const waiting = useSyncExternalStore(onKept, () => goesByItself(peekTrial()), () => true);
  const send = sends && waiting;

  useEffect(() => {
    const form = box.current;
    if (!form) return;
    // From here on this screen says itself what is missing, in the person's language. Until now the browser did.
    form.noValidate = true;
    const tower = form.elements.namedItem("tower");
    // A tower given earlier on this phone (the old questions, or a host's draft) is already chosen; it can be changed.
    if (tower instanceof HTMLSelectElement && !tower.value) tower.value = loadResident().tower ?? loadHostDraft()?.tower ?? "";
  }, []);

  /** Brings the first box that needs something into the middle of the screen. */
  const show = (key: "first" | "adult" | "terms") => {
    const el = box.current?.elements.namedItem(key);
    if (!(el instanceof HTMLInputElement)) return;
    el.focus({ preventScroll: true });
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    (el.parentElement ?? el).scrollIntoView({ block: "center", behavior: still ? "auto" : "smooth" });
  };

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (pending) return;
    const form = new FormData(e.currentTarget);
    const text = (k: string) => String(form.get(k) ?? "");
    const need: Missing = { first: name && !text("first").trim() ? "needFirst" : undefined, adult: !form.has("adult"), terms: !form.has("terms") };
    setMissing(need);
    setFailed(false);
    const first = need.first ? "first" : need.adult ? "adult" : need.terms ? "terms" : null;
    if (first) return show(first);
    const tower = isTower(text("tower")) ? text("tower") : null;
    if (send) sendNow();
    start(async () => {
      // This box is the answer now. An older one on the phone would come back into the account with the next step.
      if (name && loadResident().tower) saveResident({ ...loadResident(), tower: null });
      const res = await saveSignUp({
        name: name ? { first: text("first"), last: text("last"), tower } : undefined,
        adult: true,
        terms: true,
        alerts,
        local: localAnswers(),
      }).catch(() => null);
      if (res?.ok) {
        afterSignInStep(res.to);
        router.replace(res.to ?? "/");
      } else if (res && (res.reason === "number" || res.reason === "name")) {
        setMissing({ first: res.reason === "number" ? "number" : "needFirst" });
        show("first");
      } else setFailed(true);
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
  const ok = (key: keyof Missing) => () => setMissing((m) => (m[key] ? { ...m, [key]: undefined } : m));

  return (
    <form ref={box} action={postSignUp} onSubmit={submit} className="mt-6" data-testid="signup-form">
      {name && (
        <div className="space-y-4">
          <div>
            <label htmlFor={`${id}-f`} className="block text-body font-semibold text-ink">
              {tn("first")}
            </label>
            <input id={`${id}-f`} name="first" defaultValue={name.first} onChange={ok("first")} required maxLength={40} autoComplete="given-name" autoCapitalize="words" aria-invalid={!!missing.first || undefined} aria-describedby={missing.first ? `${id}-name-err` : undefined} className={field} />
          </div>
          <div>
            <label htmlFor={`${id}-l`} className="block text-body font-semibold text-ink">
              {tn("last")}
            </label>
            <input id={`${id}-l`} name="last" defaultValue={name.last} onChange={ok("first")} maxLength={39} autoComplete="family-name" autoCapitalize="words" className={field} />
          </div>
          {missing.first && (
            <p id={`${id}-name-err`} role="alert" className="text-small text-danger">
              {tn(missing.first)}
            </p>
          )}
          <p className="text-small text-ink-3">{tn("privacy")}</p>
          <div>
            <label htmlFor={`${id}-t`} className="block text-body font-semibold text-ink">
              {tn("tower")} <span className="text-small font-medium text-ink-3">· {t("optional")}</span>
            </label>
            {/* The phone's own list: one tap opens all 30 towers, and it works before any script has loaded. */}
            <select id={`${id}-t`} name="tower" defaultValue="" autoComplete="off" aria-describedby={`${id}-t-why`} className={field}>
              <option value="">{tn("towerPick")}</option>
              {(Object.keys(BLOCKS) as Block[]).map((b) => (
                <optgroup key={b} label={tt("block", { block: b })}>
                  {towersInBlock(b).map((code) => (
                    <option key={code} value={code}>
                      {code}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
            <p id={`${id}-t-why`} className="mt-2 text-small text-ink-3">
              {tn("towerWhy")}
            </p>
          </div>
          <div className="pt-4">
            <h2 className="font-display text-h2 text-ink">{t("title")}</h2>
            <p className="mt-1 text-body text-ink-2">{t("body")}</p>
          </div>
        </div>
      )}

      <div className="space-y-3">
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

        <Tick id={`${id}-adult`} name="adult" onChange={ok("adult")} invalid={missing.adult}>
          <label htmlFor={`${id}-adult`} className="block cursor-pointer text-body font-semibold text-ink">
            {w("adultTitle")}
          </label>
          <p className="mt-0.5 text-small text-ink-2">{w("adultBody")}</p>
        </Tick>
        {missing.adult && (
          <p role="alert" className="rounded-card bg-surface p-4 text-body text-danger shadow-card">
            {t("adultRequired")}
          </p>
        )}

        <Tick id={`${id}-terms`} name="terms" onChange={ok("terms")} invalid={missing.terms}>
          <label htmlFor={`${id}-terms`} className="block cursor-pointer text-body font-semibold text-ink">
            <KeepPairs text={w("termsTitle")} />
          </label>
          <p className="mt-0.5 text-small text-ink-2">{w.rich("termsBody", { terms: link("/terms"), privacy: link("/privacy") })}</p>
        </Tick>
        {missing.terms && (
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
      </div>
      {/* After the choices, not pinned over them: nobody is asked to agree to something still below the screen. */}
      <div className="mt-6">
        <Button type="submit" disabled={pending} aria-busy={pending}>
          {t(send ? "ctaSend" : "cta")}
        </Button>
        <p className="mt-2 text-center text-small text-ink-3">{t("reassure")}</p>
      </div>
    </form>
  );
}
