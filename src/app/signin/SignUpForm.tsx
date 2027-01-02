"use client";

import { ArrowLeft, Check } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, useSyncExternalStore, useTransition, type FormEvent, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";
import { KeepPairs } from "@/components/aangan/KeepPairs";
import { Switch } from "@/components/aangan/Switch";
import { Button, buttonVariants } from "@/components/ui/button";
import { setLocale } from "@/i18n/actions";
import { CONSENT_VERSION } from "@/lib/consent";
import { cn } from "@/lib/utils";
import { afterSignInStep, dropTower, localAnswers, towerOnPhone } from "@/lib/onboarding/local";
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

/** Back to the first of the two screens without a step in the phone's history. Only a real change of the "#…" part
 *  makes the style sheet let go of the second screen; the line after it takes the bare "#" out of the address again. */
const toFirst = () => {
  location.replace("#");
  history.replaceState(history.state, "", location.pathname + location.search);
};

/**
 * R3a · the last step of a new account: name, optional tower, and the choices of the consent screen, word for word as
 * they were on their own screen, unticked and in the same order. Someone who already has a name gets only the choices
 * (`name` = null).
 *
 * F3 (A7) · two short screens: first the name and the tower, then the choices. It is still ONE form and ONE save:
 * nothing she types reaches the server before she has said yes. Which of the two shows is decided by the address
 * ("#choices", see globals.css › .su-1 / .su-2), not by React: so "Next" works before the page's scripts have come, the
 * phone's own Back key returns to the name, and nothing typed or ticked is lost on the way, in either direction.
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
  const tc = useTranslations("common");
  const w = useTranslations(`consent.${CONSENT_VERSION}`);
  const locale = useLocale();
  const router = useRouter();
  const id = useId();
  const box = useRef<HTMLFormElement>(null);
  const choices = useRef<HTMLHeadingElement>(null);
  const byNext = useRef(false);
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
    if (tower instanceof HTMLSelectElement && !tower.value) tower.value = towerOnPhone();
    // Each of the two screens starts at its top, and a screen reader hears the new heading.
    const moved = () => {
      window.scrollTo(0, 0);
      if (location.hash === "#choices") choices.current?.focus({ preventScroll: true });
    };
    window.addEventListener("hashchange", moved);
    // Opened again on the second screen (a reload) with the name gone: back to the first.
    const first = form.elements.namedItem("first");
    if (location.hash === "#choices" && first instanceof HTMLInputElement && !first.value.trim()) toFirst();
    return () => window.removeEventListener("hashchange", moved);
  }, []);

  /** "Next": not without a first name. The link itself does the rest. (On the box around the link: with an empty
   *  name the style sheet takes the tap away from the link, so that it is dead before the scripts too.) */
  const toChoices = (e: MouseEvent<HTMLElement>) => {
    const first = box.current?.elements.namedItem("first");
    if (first instanceof HTMLInputElement && !first.value.trim()) {
      e.preventDefault();
      setMissing({ first: "needFirst" });
      return show("first");
    }
    byNext.current = true;
  };
  /** The keyboard's "Go" in a name box means Next, not "send the form": the choices come first. */
  const enter = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "Enter" || !(e.target instanceof HTMLInputElement)) return;
    e.preventDefault();
    e.target.blur();
    box.current?.querySelector<HTMLAnchorElement>('[data-testid="signup-next"]')?.click();
  };
  /** "Back" to the name: the same step the phone's Back key takes, so no second copy of the screen piles up behind. */
  const toName = (e: MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    if (byNext.current) history.back();
    else toFirst();
  };

  /** Brings the first box that needs something into the middle of the screen. */
  const show = (key: "first" | "adult" | "terms") => {
    const el = box.current?.elements.namedItem(key);
    if (!(el instanceof HTMLInputElement)) return;
    // The name is on the first of the two screens.
    if (key === "first" && location.hash === "#choices") toFirst();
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
      if (name) dropTower();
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
    <form ref={box} action={postSignUp} onSubmit={submit} className={name ? "mt-4" : "mt-6"} data-testid="signup-form">
      {name && (
        <div className="su-1 space-y-4" onKeyDown={enter} data-testid="signup-step1">
          <div>
            <p className="text-small font-semibold text-ink-3">{tn("step", { n: 1 })}</p>
            <h1 className="mt-1 font-display text-h1 text-ink">{tn("title")}</h1>
            <p className="mt-1 text-body text-ink-2">{tn("body")}</p>
          </div>
          <div>
            <label htmlFor={`${id}-f`} className="block text-body font-semibold text-ink">
              {tn("first")}
            </label>
            {/* placeholder=" ": the style sheet can tell an empty box (no second screen without a first name, scripts or not). */}
            <input id={`${id}-f`} name="first" defaultValue={name.first} onChange={ok("first")} aria-required placeholder=" " maxLength={40} autoComplete="given-name" autoCapitalize="words" enterKeyHint="next" aria-invalid={!!missing.first || undefined} aria-describedby={missing.first ? `${id}-name-err` : undefined} className={field} />
          </div>
          <div>
            <label htmlFor={`${id}-l`} className="block text-body font-semibold text-ink">
              {tn("last")}
            </label>
            <input id={`${id}-l`} name="last" defaultValue={name.last} onChange={ok("first")} maxLength={39} autoComplete="family-name" autoCapitalize="words" enterKeyHint="next" className={field} />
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
          <div className="su-next pt-2" onClick={toChoices}>
            {/* A link, not a button: it works before the scripts have come, and the phone's Back key undoes it. */}
            <a href="#choices" className={buttonVariants()} data-testid="signup-next">
              {tn("next")}
            </a>
          </div>
        </div>
      )}

      <div className={name ? "su-2" : undefined} data-testid="signup-step2">
      {name && (
        <div className="mb-4">
          <a href="#" onClick={toName} className="pressable -ml-2 inline-flex min-h-11 items-center gap-1.5 rounded-pill px-2 text-body font-semibold text-brand" data-testid="signup-back">
            <ArrowLeft className="size-5" aria-hidden />
            {tc("back")}
          </a>
          <p className="mt-2 text-small font-semibold text-ink-3">{tn("step", { n: 2 })}</p>
          <h1 ref={choices} tabIndex={-1} className="mt-1 font-display text-h1 text-ink outline-none">
            {t("title")}
          </h1>
          <p className="mt-1 text-body text-ink-2">{t("body")}</p>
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
      </div>
    </form>
  );
}
