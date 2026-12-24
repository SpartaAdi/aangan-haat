"use client";

import { useTranslations } from "next-intl";
import { useActionState, useState } from "react";
import { KeepPairs } from "@/components/aangan/KeepPairs";
import { joinWaitlist } from "@/lib/waitlist/actions";
import { JOIN_PROBLEMS } from "@/lib/waitlist/rules";
import { bandText, CHILD_BANDS, type AgeBand } from "@/lib/trials/rules";

const chip =
  "pressable inline-flex min-h-11 min-w-14 cursor-pointer items-center justify-center rounded-chip border-[1.5px] border-ink-3/40 bg-surface px-3 text-body font-semibold text-ink has-[:checked]:border-brand has-[:checked]:bg-brand-tint has-[:checked]:text-brand has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand/40";

/**
 * Join the waitlist: who · first name + age group · one consent box (child-2), or one plain line for an adult (Q6).
 * Client code only so the consent sentence always names the child being typed; the form itself is a plain post.
 */
export function JoinForm({ batch, adults, host, startBand }: { batch: string; adults: boolean; host: string; startBand: AgeBand }) {
  const t = useTranslations("waitlist");
  const tt = useTranslations("trial");
  const tc = useTranslations("consentChild");
  const [state, act, pending] = useActionState(joinWaitlist, { problem: null });
  const [me, setMe] = useState(adults);
  const [child, setChild] = useState("");
  const [band, setBand] = useState<string>(startBand);
  const [ok, setOk] = useState(false);
  const p = state.problem;
  const name = child.trim() || tc("myChild");
  const known = (JOIN_PROBLEMS as readonly string[]).includes(p ?? "");
  const text = !p ? null : known ? t(`problems.${p as (typeof JOIN_PROBLEMS)[number]}`) : tt(`problems.${p as "child" | "band" | "consent" | "no_phone" | "signed_out" | "failed"}`);
  return (
    <form action={act} className="space-y-5" data-testid="waitlist-form">
      <input type="hidden" name="batch" value={batch} />
      {adults ? (
        <input type="hidden" name="who" value="me" />
      ) : (
        <fieldset>
          <legend className="mb-2 text-body-strong text-ink">{t("who")}</legend>
          <div className="flex flex-wrap gap-2">
            {(["child", "me"] as const).map((w) => (
              <label key={w} className={chip} data-testid={`waitlist-who-${w}`}>
                <input type="radio" name="who" value={w} checked={me === (w === "me")} onChange={() => setMe(w === "me")} className="sr-only" />
                {t(w === "me" ? "me" : "myChild")}
              </label>
            ))}
          </div>
        </fieldset>
      )}
      {me ? (
        <p className="break-words text-body text-ink-2" data-testid="waitlist-self-note">{t("selfNote", { host })}</p>
      ) : (
        <>
          <label className="block">
            <span className="text-body text-ink">{tt("childName")}</span>
            <input
              name="child"
              value={child}
              onChange={(e) => {
                setChild(e.target.value);
                setOk(false);
              }}
              maxLength={30}
              autoComplete="off"
              autoCapitalize="words"
              enterKeyHint="done"
              className="mt-1 block min-h-12 w-full rounded-chip border-[1.5px] border-ink-3/40 bg-surface px-3 text-body text-ink"
              data-testid="waitlist-child"
            />
            <span className="mt-1 block text-small text-ink-3">{tt("childNameHint")}</span>
          </label>
          <fieldset>
            <legend className="mb-2 text-body text-ink">{tt("ageGroup")}</legend>
            <div className="flex flex-wrap gap-2">
              {CHILD_BANDS.map((b) => (
                <label key={b} className={chip} data-testid="waitlist-band">
                  <input type="radio" name="band" value={b} checked={band === b} onChange={() => setBand(b)} className="sr-only" />
                  {tt("band", { band: bandText(b) })}
                </label>
              ))}
            </div>
          </fieldset>
          <label className={`flex items-start gap-3 rounded-card border-[1.5px] p-3 ${p === "consent" ? "border-danger" : "border-ink-3/30"}`} data-testid="waitlist-consent">
            <input type="checkbox" name="consent" value="1" checked={ok} onChange={(e) => setOk(e.target.checked)} className="mt-1 size-6 shrink-0 accent-brand" data-testid="waitlist-consent-box" />
            <span className="min-w-0 break-words text-body text-ink">
              <KeepPairs text={tc("boxWaitlist", { child: name, host })} />{" "}
              <a href="/privacy" target="_blank" rel="noopener" className="font-semibold text-brand underline underline-offset-4">
                {tc("privacy")}
              </a>
            </span>
          </label>
        </>
      )}
      {text && (
        <p role="alert" className="break-words text-body text-danger" data-testid="waitlist-problem" data-problem={p}>
          {text}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        aria-busy={pending}
        className="pressable inline-flex min-h-[52px] w-full items-center justify-center rounded-card bg-brand px-5 py-3 text-body font-semibold text-white shadow-card disabled:opacity-60"
        data-testid="waitlist-join"
      >
        {pending ? t("joining") : t("join")}
      </button>
    </form>
  );
}
