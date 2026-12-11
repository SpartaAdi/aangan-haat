"use client";

import { BellRing } from "lucide-react";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { alertsDeviceOn, alertsOn } from "@/app/alerts/actions";
import { iosNeedsInstall, pushAdapterFor } from "@/lib/adapters/push";
import { track } from "@/lib/adapters/analytics/track";
import { notify } from "@/lib/toast";

const IosInstallSheet = dynamic(() => import("./IosInstallSheet").then((m) => m.IosInstallSheet), { ssr: false });

export type AlertsMode = "real" | "fake" | "off";
export type AlertsAsk = { mode: AlertsMode; publicKey: string | null; who: "parent" | "host"; host?: string | null; child?: string | null };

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
 * notice, when the updates corner has something in it, when a host's Today first shows a parent's note.
 * iPhone in the browser → "Add Aangan to your Home Screen first" (opens the 3-step sheet; never a dead button).
 * Alerts blocked in the phone's settings → says how to allow them, once, then hides.
 */
export function AlertsCard({ mode, publicKey, who, host, child, onDone, className }: AlertsAsk & { onDone?: () => void; className?: string }) {
  const t = useTranslations("alerts");
  const [phase, setPhase] = useState<Phase>("checking");
  const [busy, setBusy] = useState(false);
  const [sheet, setSheet] = useState(false);

  useEffect(() => {
    let live = true;
    const go = (p: Phase) => live && setPhase(p);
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
  }, [mode, publicKey]);

  const hide = () => {
    setPhase("hidden");
    onDone?.();
  };
  const notNow = () => {
    try {
      localStorage.setItem(SNOOZE, String(Date.now() + 30 * DAY));
    } catch {}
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
      void notify(t("on"));
      hide();
    } finally {
      setBusy(false);
    }
  };

  if (phase === "checking" || phase === "hidden") return null;

  const question =
    who === "host"
      ? t("askHost")
      : t("askParent", { host: host?.trim() || t("hostFallback"), child: child?.trim() || t("childFallback") });
  const btn = "pressable inline-flex min-h-12 flex-1 items-center justify-center rounded-card px-4 text-body font-semibold";

  return (
    <section className={`rounded-card bg-surface p-4 shadow-card ${className ?? ""}`} data-testid="alerts-card" data-phase={phase} aria-live="polite">
      <p className="flex items-start gap-3 text-body-strong text-ink">
        <BellRing className="mt-0.5 size-5 shrink-0 text-brand" aria-hidden />
        <span className="min-w-0 break-words">{phase === "denied" ? t("denied") : question}</span>
      </p>
      {phase === "ios" && <p className="mt-1 text-small text-ink-2">{t("iosWhy")}</p>}
      {phase === "denied" && <p className="mt-1 text-small text-ink-2">{t("deniedHow")}</p>}
      {phase === "ask" && <p className="mt-1 text-small text-ink-3">{t("lockNote")}</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        {phase === "ask" && (
          <button type="button" onClick={() => void turnOn()} disabled={busy} aria-busy={busy} className={`${btn} bg-brand text-white`} data-testid="alerts-turn-on">
            {t("turnOn")}
          </button>
        )}
        {phase === "ios" && (
          <button type="button" onClick={() => setSheet(true)} className={`${btn} bg-brand text-white`} data-testid="alerts-ios">
            {t("iosFirst")}
          </button>
        )}
        {phase === "denied" ? (
          <button type="button" onClick={deniedOk} className={`${btn} border-[1.5px] border-brand text-brand`} data-testid="alerts-denied-ok">
            {t("ok")}
          </button>
        ) : (
          <button type="button" onClick={notNow} className={`${btn} border-[1.5px] border-ink-3/40 text-ink`} data-testid="alerts-not-now">
            {t("notNow")}
          </button>
        )}
      </div>
      {sheet && <IosInstallSheet open={sheet} onOpenChange={setSheet} />}
    </section>
  );
}
