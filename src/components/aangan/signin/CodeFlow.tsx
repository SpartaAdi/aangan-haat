"use client";

import { Check } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { type ReactNode, useEffect, useId, useRef, useState, useTransition } from "react";
import type { ActionResult } from "@/app/signin/actions";
import { OTPInput } from "@/components/aangan/OTPInput";
import { Button } from "@/components/ui/button";
import type { AuthFailure } from "@/lib/adapters/auth";
import { afterSignInStep } from "@/lib/onboarding/local";
import { normalizeIndianMobile } from "@/lib/rules/links";
import { useEarlyWords } from "@/lib/use-early-words";

/** No network at the tap: a sentence under the box, and what was typed stays (R5a; it was the error screen). */
const lost = () => ({ ok: false, reason: "unknown" }) as const;
const RESEND_SECONDS = 30;

type Props = {
  kind: "phone" | "email";
  send: (value: string) => Promise<ActionResult>;
  verify: (value: string, code: string) => Promise<ActionResult>;
  /** Optional "Skip for now" (residents adding a mobile). */
  onSkip?: () => Promise<ActionResult>;
  /** Shown instead of the plain error when the code couldn't be SENT (e.g. Google/email buttons). */
  sendFallback?: ReactNode;
  /** Small print under the send button (e.g. the reCAPTCHA notice). */
  sendNote?: ReactNode;
  /** The other ways in, under the form. They step aside once a code is on its way, or when `sendFallback` takes their place. */
  others?: ReactNode;
};

/**
 * Two stages on one screen: enter number/email → enter the 6-digit code.
 * The code boxes use autocomplete="one-time-code", so iPhone and Android offer the code from the
 * SMS above the keyboard; all 6 digits in = verify automatically.
 * What someone types before the scripts have loaded is taken over; the button wakes up with them, so an early tap can't
 * send the number or email into the page's address.
 */
export function CodeFlow({ kind, send, verify, onSkip, sendFallback, sendNote, others }: Props) {
  const t = useTranslations("code");
  const tErr = useTranslations("authErrors");
  const tSignin = useTranslations("signin");
  const router = useRouter();
  const inputId = useId();
  const [value, setValue] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState<AuthFailure | null>(null);
  const [detail, setDetail] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [left, setLeft] = useState(0);
  const [pending, start] = useTransition();
  const verifying = useRef(false);
  const [ready, setReady] = useState(false);
  // R4a: a wrong number or address is named at the box when the person leaves it, and the words go as soon as it is right.
  const [visited, setVisited] = useState(false);
  const tidy = (raw: string) => (kind === "phone" ? raw.replace(/[^\d\s]/g, "").slice(0, 14) : raw);
  const early = useEarlyWords<HTMLFormElement>((typed) => {
    setValue(tidy(typed("target") ?? ""));
    setReady(true);
  });

  useEffect(() => {
    if (left <= 0) return;
    const id = window.setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => window.clearTimeout(id);
  }, [left]);

  const doSend = (target: string) =>
    start(async () => {
      setError(null);
      setDetail(null);
      const res: ActionResult = await send(target).catch(lost);
      if (res.ok) {
        setSentTo(target);
        setCode("");
        setLeft(RESEND_SECONDS);
      } else {
        setError(res.reason);
        setDetail(res.detail && /^[a-z0-9 ·_-]{1,60}$/i.test(res.detail) ? res.detail : null);
      }
    });

  const doVerify = (c: string) => {
    if (!sentTo || verifying.current) return;
    verifying.current = true;
    start(async () => {
      setError(null);
      const res: ActionResult = await verify(sentTo, c).catch(lost);
      verifying.current = false;
      if (res.ok) {
        setDone(true);
        afterSignInStep(res.to);
        router.replace(res.to ?? "/");
      } else {
        setError(res.reason);
        setCode("");
      }
    });
  };

  const showFallback = error === "send_failed" && !!sendFallback;
  const good = kind === "phone" ? !!normalizeIndianMobile(value) : /^\S+@\S+\.\S+$/.test(value.trim());
  const atBox = !sentTo && !good && (error === "invalid_input" || (visited && !!value.trim()));
  const errorText = atBox ? t(kind === "phone" ? "needMobile" : "needEmail") : error && !showFallback ? tErr(error) : null;
  const fallback = showFallback ? (
    <div role="alert" className="mt-4">
      {sendFallback}
      {detail && <p className="mt-2 break-words text-small text-ink-3">{tSignin("errorCode", { code: detail })}</p>}
    </div>
  ) : null;

  if (!sentTo) {
    return (
      <>
        <form
          ref={early}
          className="mt-6"
          onSubmit={(e) => {
            e.preventDefault();
            // Read the box itself: on a slow phone people can type before the page finishes loading,
            // and that text never reached React state.
            const raw = String(new FormData(e.currentTarget).get("target") ?? value);
            setValue(raw);
            if (!raw.trim()) return setError("invalid_input");
            doSend(raw);
          }}
        >
          <label htmlFor={inputId} className="block text-body font-semibold text-ink">
            {kind === "phone" ? t("phoneLabel") : t("emailLabel")}
          </label>
          <div className="mt-2 flex items-stretch gap-2">
            {kind === "phone" && (
              <span className="grid min-h-13 shrink-0 place-items-center rounded-chip border-[1.5px] border-line bg-chip-neutral px-3 text-body font-semibold text-ink" aria-hidden>
                +91
              </span>
            )}
            <input
              id={inputId}
              name="target"
              value={value}
              onChange={(e) => {
                setValue(tidy(e.target.value));
                if (error !== "invalid_input") return;
                setError(null);
                setVisited(true);
              }}
              onBlur={() => setVisited(true)}
              type={kind === "phone" ? "tel" : "email"}
              inputMode={kind === "phone" ? "numeric" : "email"}
              autoComplete={kind === "phone" ? "tel-national" : "email"}
              autoCapitalize="none"
              spellCheck={false}
              placeholder={kind === "phone" ? t("phonePlaceholder") : t("emailPlaceholder")}
              aria-invalid={atBox || undefined}
              aria-describedby={errorText ? `${inputId}-err` : undefined}
              className="min-h-13 w-full min-w-0 rounded-chip border-[1.5px] border-field bg-surface px-3 text-body text-ink outline-none focus:border-brand aria-invalid:border-danger"
            />
          </div>
          {errorText && (
            <p id={`${inputId}-err`} role="alert" className="mt-2 text-small text-danger">
              {errorText}
            </p>
          )}
          {fallback}
          <Button type="submit" className="mt-6" disabled={pending || !ready} aria-busy={pending}>
            {kind === "phone" ? t("sendSms") : t("sendEmail")}
          </Button>
          <p className="mt-2 text-center text-small text-ink-3">{kind === "phone" ? t("smsReassure") : t("emailReassure")}</p>
          {sendNote}
          {onSkip && (
            <div className="mt-4 text-center">
              <button
                type="button"
                className="pressable min-h-11 px-3 text-body font-semibold text-brand"
                onClick={() =>
                  start(async () => {
                    const res = await onSkip();
                    if (res.ok) {
                      afterSignInStep(res.to);
                      router.replace(res.to ?? "/");
                    }
                  })
                }
              >
                {t("skipForNow")}
              </button>
            </div>
          )}
        </form>
        {!showFallback && others}
      </>
    );
  }

  return (
    <div className="mt-6">
      <p className="text-body text-ink-2">
        {t.rich(kind === "phone" ? "sentSms" : "sentEmail", {
          to: kind === "phone" ? `+91 ${sentTo.replace(/\D/g, "").slice(-10)}` : sentTo,
          b: (c) => <strong className="break-all font-semibold text-ink">{c}</strong>,
        })}
      </p>
      <button type="button" onClick={() => { setSentTo(null); setError(null); }} className="pressable mt-1 min-h-11 text-body font-semibold text-brand">
        {kind === "phone" ? t("changeNumber") : t("changeEmail")}
      </button>
      <div className="mt-4">
        <OTPInput
          value={code}
          onChange={setCode}
          onComplete={doVerify}
          invalid={!!error}
          disabled={pending || done}
          autoFocus
          hint={kind === "phone" ? undefined : t("emailHint")}
        />
      </div>
      {errorText && (
        <p role="alert" className="mt-2 text-small text-danger">
          {errorText}
        </p>
      )}
      {fallback}
      {done && (
        <p className="pop-in mt-4 flex items-center gap-2 text-body font-semibold text-success-ink" role="status">
          <span className="grid size-7 place-items-center rounded-pill bg-success text-white">
            <Check className="size-4" strokeWidth={3} aria-hidden />
          </span>
          {t("signedIn")}
        </p>
      )}
      <div className="mt-6">
        {left > 0 ? (
          <p className="text-body text-ink-3" aria-live="polite">
            {t("resendIn", { seconds: left })}
          </p>
        ) : (
          <Button variant="ghost" size="md" className="-ml-4" disabled={pending} onClick={() => doSend(sentTo)}>
            {t("resend")}
          </Button>
        )}
      </div>
    </div>
  );
}
