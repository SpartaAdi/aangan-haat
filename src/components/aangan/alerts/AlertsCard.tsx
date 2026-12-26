"use client";

import { BellRing } from "lucide-react";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { alertsDeviceOn, alertsOn } from "@/app/alerts/actions";
import { iosNeedsInstall, pushAdapterFor } from "@/lib/adapters/push";
import { track } from "@/lib/adapters/analytics/track";
import { claim, notNow as rest } from "@/lib/prompts/queue";
import { notify } from "@/lib/toast";
import { AskCard, askNo, askYes } from "../prompts/AskCard";

const IosInstallSheet = dynamic(() => import("./IosInstallSheet").then((m) => m.IosInstallSheet), { ssr: false });

export type AlertsMode = "real" | "fake" | "off";
export type AlertsAsk = {
  mode: AlertsMode;
  publicKey: string | null;
  /** "trial" (R3a): right after "Request sent". */
  who: "parent" | "host" | "trial";
  host?: string | null;
  child?: string | null;
  /** The class and time of a trial, for the example. Never a child's name. */
  example?: { className: string; when: string };
};

const SNOOZE = "aangan.alerts.snooze";
const DENIED_SHOWN = "aangan.alerts.deniedShown";
const ON_HERE = "aangan.alerts.on";
const DAY = 86_400_000;

/** "Not now" hides the card for 30 days on this phone. */
export function alertsSnoozed(now = Date.now()): boolean {
  try {
    return Number(localStorage.getItem(SNOOZE) ?? 0) > now || localStorage.getItem(ON_HERE) === "1";
  } catch {
    return false;
  }
}
export function rememberAlertsOn(on: boolean) {
  try {
    if (on) localStorage.setItem(ON_HERE, "1");
    else localStorage.removeItem(ON_HERE);
  } catch {}
}

type Phase = "checking" | "ask" | "ios" | "denied" | "hidden";

/**
 * S8 · "Get a phone alert when … ?" — shown at a moment of value, never on first open: after a parent's first
 * notice, when the updates corner has something in it, when a host's Today first shows a parent's note, after a trial
 * request (there it also shows what one alert looks like, in the very words the app sends, marked "Example").
 * iPhone in the browser → "Add Aangan to your Home Screen first" (opens the 3-step sheet; never a dead button).
 * Alerts blocked in the phone's settings → says how to allow them, once, then hides.
 */
export function AlertsCard({ mode, publicKey, who, host, child, example, onDone, onSettled, className }: AlertsAsk & { onDone?: () => void; /** R1: false = it won't ask now, so the next card in line may. */ onSettled?: (shown: boolean) => void; className?: string }) {
  const t = useTranslations("alerts");
  const tp = useTranslations("push");
  const [phase, setPhase] = useState<Phase>("checking");
  const [busy, setBusy] = useState(false);
  const [sheet, setSheet] = useState(false);

  useEffect(() => {
    let live = true;
    const go = (p: Phase) => {
      if (!live) return;
      // R1: one card per visit. If another one has asked already, this one waits for the next visit.
      const shows = p !== "hidden" && claim("alerts");
      setPhase(shows ? p : "hidden");
      if (shows) track("prompt_shown", { prompt: "alerts", answer: "shown" });
      onSettled?.(shows);
    };
    (async () => {
      const adapter = pushAdapterFor(mode, publicKey);
      if (!adapter || alertsSnoozed()) return go("hidden");
      if (iosNeedsInstall()) return go("ios");
      const perm = adapter.permission();
      if (perm === "unsupported") return go("hidden");
      if (perm === "denied") {
        try {
          if (localStorage.getItem(DENIED_SHOWN)) return go("hidden");
        } catch {}
        return go("denied");
      }
      const sub = await adapter.current().catch(() => null);
      if (sub && (await alertsDeviceOn(sub.endpoint).catch(() => false))) {
        rememberAlertsOn(true);
        return go("hidden");
      }
      go("ask");
    })();
    return () => {
      live = false;
    };
  }, [mode, publicKey, onSettled]);

  const hide = () => {
    setPhase("hidden");
    onDone?.();
  };
  const notNow = () => {
    try {
      localStorage.setItem(SNOOZE, String(Date.now() + 30 * DAY));
    } catch {}
    rest("alerts");
    track("prompt_shown", { prompt: "alerts", answer: "not_now" });
    hide();
  };
  const deniedOk = () => {
    try {
      localStorage.setItem(DENIED_SHOWN, "1");
    } catch {}
    hide();
  };
  const turnOn = async () => {
    const adapter = pushAdapterFor(mode, publicKey);
    if (!adapter) return;
    setBusy(true);
    try {
      const sub = await adapter.subscribe().catch(() => null);
      if (!sub) {
        if (adapter.permission() === "denied") setPhase("denied");
        else void notify(t("failed"));
        return;
      }
      const r = await alertsOn(sub);
      if (!r.ok) return void notify(t("failed"));
      rememberAlertsOn(true);
      track("push_enabled");
      track("prompt_shown", { prompt: "alerts", answer: "yes" });
      void notify(t("on"));
      hide();
    } finally {
      setBusy(false);
    }
  };

  if (phase === "checking" || phase === "hidden") return null;

  const by = host?.trim() || t("hostFallback");
  const question = who === "host" ? t("askHost") : who === "trial" ? t("askTrial", { host: by }) : t("askParent", { host: by, child: child?.trim() || t("childFallback") });
  return (
    <AskCard
      className={className}
      data-testid="alerts-card"
      data-phase={phase}
      icon={<BellRing />}
      title={phase === "denied" ? t("denied") : question}
      note={phase === "ios" ? t("iosWhy") : phase === "denied" ? t("deniedHow") : t("lockNote")}
    >
      {example && phase !== "denied" && (
        <div className="mb-2 basis-full rounded-card border border-line bg-bg p-3" data-testid="alert-example">
          <p className="flex items-center justify-between gap-2 text-small text-ink-3">
            <span className="font-semibold text-ink">{tp("title")}</span>
            <span>{t("example")}</span>
          </p>
          <p className="break-words text-small text-ink">{tp("trialAccepted", { host: host?.trim() || tp("theHost"), class: example.className, when: example.when })}</p>
        </div>
      )}
      {phase === "ask" && (
        <button type="button" onClick={() => void turnOn()} disabled={busy} aria-busy={busy} className={askYes} data-testid="alerts-turn-on">
          {t("turnOn")}
        </button>
      )}
      {phase === "ios" && (
        <button type="button" onClick={() => setSheet(true)} className={askYes} data-testid="alerts-ios">
          {t("iosFirst")}
        </button>
      )}
      {phase === "denied" ? (
        <button type="button" onClick={deniedOk} className={askNo} data-testid="alerts-denied-ok">
          {t("ok")}
        </button>
      ) : (
        <button type="button" onClick={notNow} className={askNo} data-testid="alerts-not-now">
          {t("notNow")}
        </button>
      )}
      {sheet && <IosInstallSheet open={sheet} onOpenChange={setSheet} />}
    </AskCard>
  );
}
