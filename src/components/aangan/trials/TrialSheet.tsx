"use client";

import { inRange, rangeText } from "@/lib/rules/age-range";
import { CheckCircle2 } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useState, useTransition } from "react";
import { BottomSheet } from "@/components/aangan/BottomSheet";
import { KeepPairs } from "@/components/aangan/KeepPairs";
import { dayDate } from "@/lib/attendance/format";
import { timeRange } from "@/lib/host/time-range";
import { requestTrial } from "@/lib/trials/actions";
import { bandText, CHILD_BANDS, childNameOk, type RequestProblem, type SavedChild, type TrialBatch } from "@/lib/trials/rules";
import { cn } from "@/lib/utils";

const chip = (on: boolean) =>
  cn(
    "pressable inline-flex min-h-11 items-center justify-center rounded-chip border-[1.5px] px-3 py-1.5 text-body font-semibold break-words",
    on ? "border-brand bg-brand-tint text-brand" : "border-ink-3/40 bg-surface text-ink",
  );

export type TrialSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  batches: TrialBatch[];
  /** The batch of the soonest slot (pre-selected). */
  firstBatch: string;
  host: string | null;
  children: SavedChild[];
  hasPhone: boolean;
  /** Where "Add mobile number" comes back to (this page, sheet open). */
  mobileHref: string;
  locale: "en" | "hi";
};

/**
 * S10 · the trial sheet: class (if more than one) · day chips · who it's for · consent (child) · Request trial.
 * One sheet, no page reload. A failed send says "Not sent" with Retry; never a false "Sent".
 */
export function TrialSheet(p: TrialSheetProps) {
  const t = useTranslations("trial");
  const tc = useTranslations("consentChild");
  const [batchId, setBatchId] = useState(p.firstBatch);
  const batch = p.batches.find((b) => b.id === batchId) ?? p.batches[0]!;
  const [date, setDate] = useState(batch.slots[0]?.date ?? "");
  const adults = batch.age_band === "adults";
  const [picked, setPicked] = useState<string | null>(p.children[0]?.name ?? null); // a saved child, or null = type one
  const [name, setName] = useState("");
  const [band, setBand] = useState<string>(p.children[0]?.age_band ?? (adults ? "5-7" : batch.age_band));
  const [consent, setConsent] = useState(false);
  const [problem, setProblem] = useState<RequestProblem | "offline" | null>(null);
  const [sent, setSent] = useState(false);
  const [pending, start] = useTransition();

  const child = picked ?? name.trim();
  const childShown = child || tc("myChild");
  const host = p.host ?? tc("theHost");
  const slot = batch.slots.find((s) => s.date === date) ?? batch.slots[0];

  const chooseBatch = (id: string) => {
    const b = p.batches.find((x) => x.id === id);
    if (!b) return;
    setBatchId(id);
    setDate(b.slots[0]?.date ?? "");
    if (b.age_band !== "adults" && !picked) setBand(b.age_band);
    setProblem(null);
  };

  const send = () =>
    start(async () => {
      setProblem(null);
      if (!slot) return setProblem("slot");
      if (!adults) {
        if (!childNameOk(child)) return setProblem("child");
        if (!consent) {
          // The box may be below the fold of the sheet: bring it into view so the parent sees what to tick.
          document.querySelector('[data-testid="trial-consent"]')?.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
          return setProblem("consent");
        }
      }
      try {
        const r = await requestTrial({ batch: batch.id, date: slot.date, forSelf: adults, child: adults ? null : child, band: adults ? null : band, consent, locale: p.locale });
        if (r.ok) setSent(true);
        else setProblem(r.problem);
      } catch {
        setProblem("offline");
      }
    });

  if (sent)
    return (
      <BottomSheet open={p.open} onOpenChange={p.onOpenChange} title={t("sentTitle")}>
        <div className="pb-safe space-y-4" data-testid="trial-sent" aria-live="polite">
          <p className="flex items-start gap-2 text-body text-ink">
            <CheckCircle2 className="tick-in mt-0.5 size-6 shrink-0 text-success" aria-hidden />
            <span className="break-words">{p.host ? t("sentBody", { host: p.host }) : t("sentBodyNoHost")}</span>
          </p>
          <Link href="/activities" prefetch={false} className="pressable inline-flex min-h-[52px] w-full items-center justify-center rounded-card bg-brand px-5 py-3 text-body font-semibold text-white shadow-card">
            {t("seeActivities")}
          </Link>
        </div>
      </BottomSheet>
    );

  const problemText = (k: RequestProblem | "offline") =>
    k === "offline" ? t("notSent") : t(`problems.${k}`, { child: childShown, host });

  return (
    <BottomSheet
      open={p.open}
      onOpenChange={p.onOpenChange}
      title={t("sheetTitle")}
      description={p.host ? t("sheetBody", { host: p.host }) : t("sheetBodyNoHost")}
      footer={
        p.hasPhone ? (
          <div className="pb-3">
            {problem && (
              <p role="alert" className="mb-2 break-words text-body text-danger" data-testid="trial-problem" data-problem={problem}>
                {problemText(problem)}
              </p>
            )}
            <button
              type="button"
              onClick={send}
              disabled={pending}
              aria-busy={pending}
              data-testid="trial-request"
              className="pressable inline-flex min-h-[52px] w-full items-center justify-center rounded-card bg-brand px-5 py-3 text-body font-semibold text-white shadow-card disabled:opacity-60"
            >
              {pending ? t("sending") : problem === "offline" ? t("retry") : t("request")}
            </button>
          </div>
        ) : undefined
      }
    >
      <div className="space-y-5" data-testid="trial-sheet">
        {p.batches.length > 1 && (
          <fieldset>
            <legend className="mb-2 text-body-strong text-ink">{t("pickBatch")}</legend>
            <div className="flex flex-wrap gap-2">
              {p.batches.map((b) => (
                <button key={b.id} type="button" className={chip(b.id === batch.id)} aria-pressed={b.id === batch.id} onClick={() => chooseBatch(b.id)} data-testid="trial-batch">
                  {b.age_band === "adults" ? b.name : `${b.name} · ${t("band", { band: rangeText(b.age_band, b.age_band_to) })}`}
                </button>
              ))}
            </div>
          </fieldset>
        )}

        <fieldset>
          <legend className="mb-2 text-body-strong text-ink">{t("pickDay")}</legend>
          <div className="flex flex-wrap gap-2">
            {batch.slots.map((s) => (
              <button key={s.date} type="button" className={chip(s.date === slot?.date)} aria-pressed={s.date === slot?.date} onClick={() => setDate(s.date)} data-testid="trial-slot">
                {dayDate(s.date, p.locale)} · {timeRange(s.start, s.end)}
              </button>
            ))}
          </div>
        </fieldset>

        {adults ? (
          <section>
            <h3 className="text-body-strong text-ink">{t("forYouTitle")}</h3>
            <p className="mt-1 text-body text-ink-2">{t("forYouBody")}</p>
          </section>
        ) : (
          <fieldset className="space-y-3">
            <legend className="mb-2 text-body-strong text-ink">{t("whoTitle")}</legend>
            {p.children.length > 0 && (
              <div className="flex flex-wrap gap-2" aria-label={t("pickChild")}>
                {p.children.map((c) => (
                  <button
                    key={c.name}
                    type="button"
                    className={chip(picked === c.name)}
                    aria-pressed={picked === c.name}
                    data-testid="trial-saved-child"
                    onClick={() => {
                      setPicked(c.name);
                      setBand(c.age_band);
                      setConsent(false);
                    }}
                  >
                    {c.name}
                  </button>
                ))}
                <button type="button" className={chip(picked === null)} aria-pressed={picked === null} onClick={() => { setPicked(null); setConsent(false); }} data-testid="trial-other-child">
                  {t("someoneElse")}
                </button>
              </div>
            )}
            {picked === null && (
              <label className="block">
                <span className="text-body text-ink">{t("childName")}</span>
                <input
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    setConsent(false);
                  }}
                  maxLength={30}
                  autoComplete="off"
                  autoCapitalize="words"
                  enterKeyHint="done"
                  data-testid="trial-child-name"
                  className="mt-1 block min-h-12 w-full rounded-chip border-[1.5px] border-ink-3/40 bg-surface px-3 text-body text-ink"
                />
                <span className="mt-1 block text-small text-ink-3">{t("childNameHint")}</span>
              </label>
            )}
            <div>
              <p className="mb-2 text-body text-ink">{t("ageGroup")}</p>
              <div className="flex flex-wrap gap-2">
                {CHILD_BANDS.map((b) => (
                  <button key={b} type="button" className={chip(band === b)} aria-pressed={band === b} onClick={() => setBand(b)} data-testid="trial-band">
                    {t("band", { band: bandText(b) })}
                  </button>
                ))}
              </div>
              {/* S10d Part F: warn only outside the class's range; the parent may still book (Aditya, 14 Dec). */}
              {!inRange(band, batch.age_band, batch.age_band_to) && (
                <p className="mt-2 break-words text-small font-semibold text-warn-ink" data-testid="trial-band-other">
                  {t("bandOther", { band: rangeText(batch.age_band, batch.age_band_to) })}
                </p>
              )}
            </div>
          </fieldset>
        )}

        {!p.hasPhone ? (
          <section className="rounded-card bg-brand-tint p-4" data-testid="trial-need-mobile">
            <h3 className="text-body-strong text-ink">{t("needMobileTitle")}</h3>
            <p className="mt-1 text-body text-ink-2">{t("needMobileBody")}</p>
            <a href={p.mobileHref} className="pressable mt-3 inline-flex min-h-[52px] w-full items-center justify-center rounded-card bg-brand px-5 py-3 text-body font-semibold text-white shadow-card">
              {t("addMobile")}
            </a>
          </section>
        ) : (
          !adults && (
            <label className={`flex items-start gap-3 rounded-card border-[1.5px] p-3 ${problem === "consent" ? "border-danger" : "border-ink-3/30"}`} data-testid="trial-consent">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                className="mt-1 size-6 shrink-0 accent-brand"
                data-testid="trial-consent-box"
              />
              <span className="min-w-0 text-body text-ink">
                <span className="break-words"><KeepPairs text={tc("box", { child: childShown, host })} /></span>{" "}
                <a href="/privacy" target="_blank" rel="noopener" className="font-semibold text-brand underline underline-offset-4">
                  {tc("privacy")}
                </a>
              </span>
            </label>
          )
        )}
      </div>
    </BottomSheet>
  );
}
