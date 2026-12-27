"use client";

import { ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { BioBox } from "@/app/host/BioBox";
import { WhenFields } from "@/app/host/when/WhenFields";
import { SetupFoot } from "@/components/aangan/onboarding/SetupFoot";
import { showNeed } from "@/components/aangan/onboarding/show-need";
import { BIO_MAX, BIO_MIN } from "@/lib/host/rules";
import { onSending, sendingIdle, sendingNow } from "@/lib/host/send-photos";
import { cleanTimings, timingsValid, type Timings } from "@/lib/host/timings";
import type { BusinessType } from "@/lib/onboarding/catalog";
import { dropPhotos } from "@/lib/onboarding/photos";
import { forgetWords, keepWords, wordsFor } from "@/lib/onboarding/words";
import { sendPage } from "./actions";

type Line = { key: string; label: string; href: string };

/**
 * R4a · "Check and send", under the page itself: a few lines about the host, when they work (not for classes: their batch
 * says it), what is still to do, the Host Agreement in short with its tick, and one button.
 */
export function SendStep({ page, type, bio, suggestions, timings, askWhen, left, blocked, agreement, facts }: {
  page: string;
  type: BusinessType;
  bio: string;
  suggestions: string[];
  timings: Timings | null;
  askWhen: boolean;
  /** Only what the host can do on another screen. */
  left: Line[];
  /** No page of theirs can go live now, and why. */
  blocked: { text: string; link: string; href: string } | null;
  /** null = this version is ticked already. */
  agreement: { version: string; lines: string[] } | null;
  facts: string[];
}) {
  const t = useTranslations("setup");
  const th = useTranslations("hostAgreement");
  const tb = useTranslations("bio");
  const tw = useTranslations("when");
  const tp = useTranslations("publish");
  const tx = useTranslations("content");
  const router = useRouter();
  const sending = useSyncExternalStore(onSending, sendingNow, sendingIdle).now > 0;
  const words = useRef(bio);
  const [size, setSize] = useState(bio.trim().length);
  const [when, setWhen] = useState<Timings>(timings ?? { mode: "times", days: [] });
  const [ticked, setTicked] = useState<string | null>(null);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [wrong, setWrong] = useState<string | null>(null);

  useEffect(() => {
    const kept = wordsFor(page).when as Timings | undefined;
    if (kept && !timings && Array.isArray(kept.days)) queueMicrotask(() => setWhen(kept));
  }, [page, timings]);
  // The tick belongs to the wording it was given for. If the agreement on this screen changes, the box is empty again.
  const version = agreement?.version;
  const tick = !!version && ticked === version;

  const whenOk = !askWhen || timingsValid(cleanTimings(when));
  const need = left.length ? "left" : size < BIO_MIN ? "bio" : !whenOk ? "when" : agreement && !tick ? "agreement" : null;
  const say = (n: string) => tried && need === n;

  const send = async () => {
    if (busy) return;
    setTried(true);
    setProblem(null);
    setWrong(null);
    if (blocked) return showNeed("blocked");
    if (sending) return setProblem(t("sendPhotos"));
    if (need) return showNeed(need);
    setBusy(true);
    const r = await sendPage(page, { bio: words.current, timings: askWhen ? cleanTimings(when) : null, version: version ?? null }).catch(() => ({ ok: false, problem: "failed" }) as const);
    if (r.ok) {
      forgetWords();
      void dropPhotos(page);
      return router.replace("/onboarding/setup?s=sent");
    }
    setBusy(false);
    if (r.problem === "content") {
      setWrong(tx(r.content.kind, { word: r.content.word }));
      return showNeed("bio");
    }
    if (r.problem === "agreement") setTicked(null);
    setProblem(r.problem === "agreement" ? t("agreementChanged") : r.problem === "stopped" || r.problem === "leaving" ? tp(r.problem) : r.problem === "missing" ? null : t("sendFailed"));
    if (r.problem !== "failed") router.refresh();
  };

  return (
    <div className="space-y-6">
      {left.length > 0 && (
        <section data-need="left" className="scroll-mt-20" data-testid="send-left">
          <h2 className="font-display text-h2 text-ink">{t("step.still")}</h2>
          <ul className="lines">
            {left.map((l) => (
              <li key={l.key}>
                <Link href={l.href} prefetch={false} className="pressable flex min-h-13 items-center justify-between gap-2 py-2.5 text-body font-semibold text-brand" data-testid={`left-${l.key}`}>
                  <span className="min-w-0 break-words">{l.label}</span>
                  <ChevronRight className="size-5 shrink-0" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section data-need="bio" className="scroll-mt-20 space-y-3">
        <h2 className="font-display text-h2 text-ink">{tb("title")}</h2>
        <p className="-mt-2 text-small text-ink-3">{tb("privacy")}</p>
        <BioBox
          initial={bio}
          kept={() => wordsFor(page).bio}
          suggestions={suggestions}
          min={BIO_MIN}
          max={BIO_MAX}
          rows={3}
          wrong={!!wrong || say("bio")}
          onText={(text) => {
            words.current = text;
            setSize(text.trim().length);
            setWrong(null);
            if (text !== bio) keepWords(page, { bio: text });
          }}
        />
        {(wrong || say("bio")) && (
          <p role="alert" className="break-words text-small font-semibold text-danger" data-testid="need-bio">
            {wrong ?? t("need.bio", { n: BIO_MIN })}
          </p>
        )}
      </section>
      {askWhen && (
        <section data-need="when" className="scroll-mt-20 space-y-3">
          <h2 className="font-display text-h2 text-ink">{t("whenLabel")}</h2>
          <WhenFields
            short
            type={type}
            value={when}
            onChange={(v) => {
              setWhen(v);
              setWrong(null);
              keepWords(page, { when: v });
            }}
          />
          {say("when") && (
            <p role="alert" className="text-small font-semibold text-danger" data-testid="need-when">
              {tw("needPick")}
            </p>
          )}
        </section>
      )}
      <section data-need="agreement" className="scroll-mt-20">
        {agreement ? (
          <>
            <h2 className="text-body-strong text-ink">{th("intro")}</h2>
            <ul className="mt-2 list-disc space-y-1.5 pl-5 text-small text-ink-2" data-testid="host-agreement-lines">
              {agreement.lines.map((l) => (
                <li key={l} className="break-words">{l}</li>
              ))}
            </ul>
            <Link href="/host-agreement?from=setup" prefetch={false} className="pressable mt-1 inline-flex min-h-11 items-center text-body font-semibold text-brand underline underline-offset-4">
              {th("read")}
            </Link>
            <label className="pressable mt-1 flex cursor-pointer items-start gap-3 rounded-card border-[1.5px] border-line bg-surface p-4 has-[:checked]:border-brand has-[:checked]:bg-brand-tint">
              <input type="checkbox" name="agree" checked={tick} onChange={(e) => setTicked(e.target.checked ? agreement.version : null)} className="mt-0.5 size-6 shrink-0 accent-brand" data-testid="host-agreement-tick" />
              <span className="min-w-0 break-words text-body text-ink">{th("tick")}</span>
            </label>
            {say("agreement") && (
              <p role="alert" className="mt-1.5 text-small font-semibold text-danger" data-testid="need-agreement">
                {th("needTick")}
              </p>
            )}
          </>
        ) : (
          <p className="text-body text-ink-2">
            {t("agreed")}{" "}
            <Link href="/host-agreement?from=setup" prefetch={false} className="pressable inline-flex min-h-11 items-center font-semibold text-brand underline underline-offset-4">
              {th("read")}
            </Link>
          </p>
        )}
      </section>
      <ul className="space-y-1 text-small text-ink-2" data-testid="send-facts">
        {facts.map((f) => (
          <li key={f}>{f}</li>
        ))}
      </ul>
      {blocked && (
        <section data-need="blocked" className="scroll-mt-20 rounded-card bg-surface p-4 shadow-card" data-testid="publish-blocked">
          <p className="text-body text-warn-ink">{blocked.text}</p>
          <Link href={blocked.href} prefetch={false} className="pressable mt-1 inline-flex min-h-11 items-center text-body font-semibold text-brand underline underline-offset-4">
            {blocked.link}
          </Link>
        </section>
      )}
      <SetupFoot label={busy ? t("sendNow") : t("send")} ready={!need && !blocked && !sending} busy={busy} problem={problem ?? (say("left") ? t("stillTap", { what: left[0]!.label }) : null)} onNext={() => void send()} testId="setup-send" />
    </div>
  );
}
