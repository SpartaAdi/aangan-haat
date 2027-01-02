"use client";

import { inRange, rangeText } from "@/lib/rules/age-range";
import { ArrowDown, Check } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { AlertsCard, type AlertsMode } from "@/components/aangan/alerts/AlertsCard";
import { BottomSheet } from "@/components/aangan/BottomSheet";
import { Dotted } from "@/components/aangan/Dotted";
import { KeepPairs } from "@/components/aangan/KeepPairs";
import { track } from "@/lib/adapters/analytics/track";
import { dayDate } from "@/lib/attendance/format";
import { timeRange } from "@/lib/host/time-range";
import { slowGuard, useSlowWords } from "@/lib/slow";
import { requestTrial } from "@/lib/trials/actions";
import { openedFrom, type From } from "@/lib/trials/from";
import { forgetTrial, goesByItself, keepTrial, takeTrial } from "@/lib/trials/kept";
import { trialWay } from "@/lib/trials/road";
import { bandText, CHILD_BANDS, childNameOk, slotShort, type RequestProblem, type SavedChild, type Slot, type TrialBatch } from "@/lib/trials/rules";
import { cn } from "@/lib/utils";

/** F3 (A6): the days and the age groups each stand in ONE row that moves sideways, so the consent tick comes up into view. */
const row = "-mx-4 -my-1 flex gap-2 overflow-x-auto px-4 py-1"; // the padding is room for a focus ring; the margin takes it back
const one = "shrink-0 whitespace-nowrap";

const chip = (on: boolean) =>
  cn(
    "pressable inline-flex min-h-11 max-w-full items-center justify-center rounded-pill border-[1.5px] px-3.5 py-1.5 text-body font-semibold [overflow-wrap:anywhere]",
    on ? "border-brand bg-brand text-white" : "border-line bg-surface text-ink",
  );

export type TrialSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** This host's page: its code, name, and address without anything behind it. */
  page: { code: string; name: string; to: string };
  batches: TrialBatch[];
  /** The batch of the soonest slot (pre-selected). */
  firstBatch: string;
  host: string | null;
  children: SavedChild[];
  /** Whose phone this is now: a key of the account, perhaps one that stopped half way (it goes on where it stopped). Null: a visitor. */
  who: string | null;
  /** Has a name and has agreed to the terms. */
  agreed: boolean;
  /** Signed in, agreed, and with a mobile: the request goes out from this sheet. Everybody else goes on to what is missing. */
  ready: boolean;
  /** Straight from this trial's own sign-in (?trial=send). */
  arrived: boolean;
  alerts: { mode: AlertsMode; publicKey: string | null };
  locale: "en" | "hi";
};

type Problem = RequestProblem | "offline" | "moved";
/** The database's last word on this request: nothing of it needs to wait on the phone any longer. */
const FINAL: Problem[] = ["already", "declined", "own", "gone"];

const nextDay = (b: TrialBatch | undefined, taken: string[]): Slot | undefined => b?.slots.find((s) => !taken.includes(`${b.id} ${s.date}`));

/**
 * S10 · the trial sheet: class (if more than one) · day · who it's for · consent (child) · Request trial. One sheet, no
 * page reload. A failed send says "Not sent" with Retry; never a false "Sent".
 *
 * R3a: it opens before signing in. "Request trial" keeps what was typed on this phone (src/lib/trials/kept.ts), and after
 * signing in the request goes out by itself, once, from here. Nobody types anything twice, and nothing about a child
 * leaves the phone before the parent has an account and has agreed.
 */
export function TrialSheet(p: TrialSheetProps) {
  const t = useTranslations("trial");
  const tc = useTranslations("consentChild");
  const slowWords = useSlowWords();
  const router = useRouter();

  const [kept] = useState(() => takeTrial(p.page.code, p.who, p.arrived));
  // Asked at the moment it is needed: the phone notes how the page was opened only after the screen is up.
  const from = (): From => (kept?.from as From | undefined) ?? openedFrom(p.page.code);
  const fresh = p.arrived && goesByItself(kept);
  const keptBatch = kept ? p.batches.find((b) => b.id === kept.batch) : undefined;
  const lost = !!kept && !keptBatch?.slots.some((s) => s.date === kept.date); // that day (or class) can't be booked any more
  const start = keptBatch && nextDay(keptBatch, []) ? keptBatch : (p.batches.find((b) => b.id === p.firstBatch) ?? p.batches[0]!);

  const [taken, setTaken] = useState<string[]>([]);
  const [batchId, setBatchId] = useState(start.id);
  const batch = p.batches.find((b) => b.id === batchId) ?? start;
  const [date, setDate] = useState(kept && !lost ? kept.date : (start.slots[0]?.date ?? ""));
  const slot = batch.slots.find((s) => s.date === date && !taken.includes(`${batch.id} ${s.date}`)) ?? nextDay(batch, taken);
  const adults = batch.age_band === "adults";

  const saved = p.children.find((c) => c.name === kept?.child?.name);
  const [picked, setPicked] = useState<string | null>(kept ? (saved?.name ?? null) : (p.children[0]?.name ?? null)); // a saved child, or null = type one
  const [name, setName] = useState(kept?.child && !saved ? kept.child.name : "");
  // A class for one age group: that group is chosen already. For a range nobody can know it.
  const own = (b: TrialBatch) => (b.age_band === "adults" || (b.age_band_to && b.age_band_to !== b.age_band) ? "" : b.age_band);
  const [band, setBand] = useState<string>(kept?.child?.band ?? p.children[0]?.age_band ?? own(start));
  // Ticked a moment ago on the way to signing in: still ticked. Anyone who comes back later ticks again.
  const [tick, setTick] = useState<"en" | "hi" | null>(fresh ? kept.tick : null);

  const [problem, setProblem] = useState<Problem | null>(lost ? "moved" : null);
  const [was, setWas] = useState(lost && kept ? kept.date : "");
  const [phase, setPhase] = useState<"form" | "sending" | "sent">(fresh && p.ready && !lost ? "sending" : "form");
  const [sentLine, setSentLine] = useState("");
  const [leaving, leave] = useTransition();
  const busy = useRef(false);
  const unheard = useRef(false); // an answer got lost: the request may be there already

  const child = picked ?? name.trim();
  const childShown = child || tc("myChild");
  const host = p.host ?? tc("theHost");
  const needsMobile = p.agreed && !p.ready;

  const chooseBatch = (id: string) => {
    const b = p.batches.find((x) => x.id === id);
    if (!b) return;
    setBatchId(id);
    setDate(nextDay(b, taken)?.date ?? "");
    if (!picked) setBand(own(b) || band);
    setProblem(null);
  };

  const line = (b: TrialBatch, s: Slot) => `${dayDate(s.date, p.locale)} · ${timeRange(s.start, s.end)} · ${b.name}`;

  /** Can't go from here yet: keep it on this phone, and on to signing in or the mobile. */
  const wait = (s: Slot, way: string) => {
    keepTrial({
      at: Date.now(),
      code: p.page.code,
      to: p.page.to,
      page: p.page.name,
      host: p.host,
      batch: batch.id,
      batchName: batch.name,
      date: s.date,
      start: s.start,
      end: s.end,
      child: adults ? null : { name: child, band },
      tick: adults ? null : tick,
      from: from(),
      who: p.who ?? undefined,
    });
    // /trial/mobile is a road, not a screen: the browser itself follows it.
    if (way.startsWith("/signin")) leave(() => router.push(way));
    else window.location.assign(way);
  };

  const send = async (s: Slot) => {
    if (busy.current) return;
    busy.current = true;
    setProblem(null);
    setPhase("sending");
    try {
      const r = await slowGuard(
        requestTrial({ batch: batch.id, date: s.date, forSelf: adults, child: adults ? null : child, band: adults ? null : band, consent: tick !== null, locale: tick ?? p.locale, page: p.page.code, batchName: batch.name }),
        slowWords,
      );
      if (r.ok) {
        forgetTrial();
        // Once per request: one that was there already was counted when it was made, unless its answer never came.
        if (!r.was || unheard.current) track("trial_requested", { from: from() });
        setSentLine(line(batch, s));
        return setPhase("sent");
      }
      setPhase("form");
      if (r.problem === "signed_out") return wait(s, trialWay(p.page.to, "send", false));
      if (r.problem === "slot") {
        // Gone while they were signing in or choosing. Never another day by itself: they see it, and tap.
        setTaken((x) => [...x, `${batch.id} ${s.date}`]);
        setWas(s.date);
        router.refresh();
        return setProblem("moved");
      }
      if (FINAL.includes(r.problem)) forgetTrial();
      setProblem(r.problem);
    } catch {
      unheard.current = true;
      setPhase("form");
      setProblem("offline");
    } finally {
      busy.current = false;
    }
  };

  // Signed in just now, and ticked before: it goes out without another tap.
  const first = useRef(phase === "sending");
  useEffect(() => {
    if (!first.current || !slot) return;
    first.current = false;
    void send(slot);
    // Once, when the sheet opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // F3 (A6): is the consent tick below the edge of the sheet? Then the sheet says so ("More below").
  const [below, setBelow] = useState(false);
  // To the top of the sheet, not its middle: with Bigger text the sentence is taller than the sheet, and the tick is at its start.
  const toTick = () => document.querySelector('[data-testid="trial-consent"]')?.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  useEffect(() => {
    if (!p.open || phase === "sent") return;
    let area: HTMLElement | null = null;
    const look = () => {
      const tickBox = document.querySelector('[data-testid="trial-consent-box"]');
      area ??= tickBox?.closest<HTMLElement>(".overflow-y-auto") ?? null;
      setBelow(!!tickBox && !!area && tickBox.getBoundingClientRect().bottom > area.getBoundingClientRect().bottom);
    };
    // The sheet is drawn a moment after it opens, and it slides up: look again when it has settled.
    const timers = [0, 350, 800].map((ms) => window.setTimeout(() => (look(), area?.addEventListener("scroll", look, { passive: true })), ms));
    window.addEventListener("resize", look);
    return () => {
      timers.forEach(clearTimeout);
      window.removeEventListener("resize", look);
      area?.removeEventListener("scroll", look);
    };
  }, [p.open, phase, picked, batch.id]);

  const ask = () => {
    if (leaving || busy.current) return;
    if (!slot) return setProblem("gone");
    if (!adults) {
      if (!childNameOk(child)) return setProblem("child");
      if (!band) return setProblem("band");
      if (!tick) {
        // The box may be below the fold of the sheet: bring it into view so the parent sees what to tick.
        toTick();
        return setProblem("consent");
      }
    }
    if (p.ready) void send(slot);
    else wait(slot, trialWay(p.page.to, "send", p.who !== null));
  };

  if (phase === "sent")
    return (
      <BottomSheet open={p.open} onOpenChange={p.onOpenChange} title={t("sentTitle")}>
        <div className="space-y-5" data-testid="trial-sent">
          <div className="flex items-center gap-3" aria-live="polite">
            <span aria-hidden className="tick-in grid size-13 shrink-0 place-items-center rounded-pill bg-success text-white ring-6 ring-success-tint">
              <Check className="size-7" strokeWidth={3} />
            </span>
            <p className="min-w-0 text-body text-ink-2 [overflow-wrap:anywhere]">
              <span className="block text-body-strong text-ink">{adults ? p.page.name : `${child} · ${p.page.name}`}</span>
              <Dotted text={sentLine} />
            </p>
          </div>
          <AlertsCard mode={p.alerts.mode} publicKey={p.alerts.publicKey} who="trial" host={p.host} example={slot && { className: batch.name, when: slotShort(slot, p.locale) }} />
          <section>
            <h3 className="text-body-strong text-ink">{t("nowTitle")}</h3>
            <p className="mt-0.5 break-words text-body text-ink-2">{t("nowBody", { host: p.host ?? t("theHost") })}</p>
          </section>
          <Link href="/activities" prefetch={false} className="pressable inline-flex min-h-[52px] w-full items-center justify-center rounded-card bg-brand px-5 py-3 text-center text-body font-semibold text-white">
            {t("seeActivities")}
          </Link>
        </div>
      </BottomSheet>
    );

  const sending = phase === "sending";
  const problemText = (k: Problem) =>
    k === "offline"
      ? t("notSent")
      : k === "moved"
        ? slot
          ? t("moved", { day: dayDate(was, p.locale), next: dayDate(slot.date, p.locale) })
          : t("problems.gone")
        : t(`problems.${k}`, { child: childShown, host });

  return (
    <BottomSheet
      open={p.open}
      onOpenChange={p.onOpenChange}
      tall
      title={t("sheetTitle")}
      description={p.host ? t("sheetBody", { host: p.host }) : t("sheetBodyNoHost")}
      footer={
        <div className="pb-1">
          {/* F3 (A6): where the tick can't be on the first screen (a small phone, Bigger text), say that something is below. */}
          {below && !problem && (
            <button type="button" onClick={toTick} className="pressable -mt-2 mb-1 flex min-h-11 w-full items-center justify-center gap-1.5 text-body font-semibold text-brand" data-testid="trial-more-below">
              <ArrowDown className="size-5" aria-hidden />
              {t("moreBelow")}
            </button>
          )}
          {problem && (
            <p role="alert" className="mb-2 break-words text-body font-semibold text-danger" data-testid="trial-problem" data-problem={problem === "moved" ? "slot" : problem}>
              {problemText(problem)}
            </p>
          )}
          <button
            type="button"
            onClick={ask}
            disabled={sending || leaving || !slot}
            aria-busy={sending || leaving}
            data-testid="trial-request"
            className="pressable inline-flex min-h-[52px] w-full items-center justify-center rounded-card bg-brand px-5 py-3 text-center text-body font-semibold text-white disabled:opacity-60"
          >
            {sending ? t("sending") : problem === "offline" ? t("retry") : needsMobile ? t("addMobile") : t("request")}
          </button>
          {!p.agreed && <p className="mt-1.5 text-center text-small text-ink-2">{t("signInNext")}</p>}
        </div>
      }
    >
      <div className="space-y-3" data-testid="trial-sheet">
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

        <fieldset className="min-w-0">
          <legend className="mb-2 text-body-strong text-ink">{t("pickDay")}</legend>
          <div className={row} data-testid="trial-days">
            {batch.slots.map((s) => {
              const full = taken.includes(`${batch.id} ${s.date}`);
              return (
                <button key={s.date} type="button" disabled={full} className={cn(chip(s.date === slot?.date), one, full && "text-ink-3 line-through")} aria-pressed={s.date === slot?.date} onClick={() => { setDate(s.date); setProblem(null); }} data-testid="trial-slot">
                  <span>
                    <Dotted text={`${dayDate(s.date, p.locale)} · ${timeRange(s.start, s.end)}`} />
                  </span>
                </button>
              );
            })}
          </div>
        </fieldset>

        {adults ? (
          <section>
            <h3 className="text-body-strong text-ink">{t("forYouTitle")}</h3>
            <p className="mt-1 text-body text-ink-2">{t("forYouBody")}</p>
          </section>
        ) : (
          <fieldset className="min-w-0 space-y-3">
            {/* F3 (A6): with no saved child the box below already says whose name it is; the heading is only read out. */}
            <legend className={p.children.length > 0 ? "mb-2 text-body-strong text-ink" : "sr-only"}>{t("whoTitle")}</legend>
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
                      setTick(null);
                    }}
                  >
                    {c.name}
                  </button>
                ))}
                <button type="button" className={chip(picked === null)} aria-pressed={picked === null} onClick={() => { setPicked(null); setTick(null); }} data-testid="trial-other-child">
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
                    setTick(null);
                    if (problem === "child") setProblem(null);
                  }}
                  maxLength={30}
                  autoComplete="off"
                  autoCapitalize="words"
                  enterKeyHint="done"
                  aria-invalid={problem === "child" || undefined}
                  data-testid="trial-child-name"
                  className="mt-1 block min-h-12 w-full rounded-chip border-[1.5px] border-field bg-surface px-3 text-body text-ink outline-none focus:border-brand aria-invalid:border-danger"
                />
                <span className="mt-1 block text-small text-ink-3">{t("childNameHint")}</span>
              </label>
            )}
            <div>
              <p className="mb-2 text-body text-ink">{t("ageGroup")}</p>
              <div className={row} data-testid="trial-bands">
                {CHILD_BANDS.map((b) => (
                  <button key={b} type="button" className={cn(chip(band === b), one)} aria-pressed={band === b} onClick={() => { setBand(b); if (problem === "band") setProblem(null); }} data-testid="trial-band">
                    {t("band", { band: bandText(b) })}
                  </button>
                ))}
              </div>
              {/* S10d Part F: warn only outside the class's range; the parent may still book (Aditya, 14 Dec). */}
              {band && !inRange(band, batch.age_band, batch.age_band_to) && (
                <p className="mt-2 break-words text-small font-semibold text-warn-ink" data-testid="trial-band-other">
                  {t("bandOther", { band: rangeText(batch.age_band, batch.age_band_to) })}
                </p>
              )}
            </div>
          </fieldset>
        )}

        {!adults && (
          <label className={`flex items-start gap-3 rounded-card border-[1.5px] bg-surface p-3 ${problem === "consent" ? "border-danger" : "border-field has-checked:border-brand"}`} data-testid="trial-consent">
            <input
              type="checkbox"
              checked={tick !== null}
              onChange={(e) => {
                setTick(e.target.checked ? p.locale : null);
                if (problem === "consent") setProblem(null);
              }}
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
        )}

        {needsMobile && (
          <section className="rounded-card bg-brand-tint p-4" data-testid="trial-need-mobile">
            <h3 className="text-body-strong text-ink">{t("needMobileTitle")}</h3>
            <p className="mt-1 text-body text-ink-2">{t("needMobileBody")}</p>
          </section>
        )}
      </div>
    </BottomSheet>
  );
}
