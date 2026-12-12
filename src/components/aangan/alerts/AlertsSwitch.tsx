"use client";

import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import { useEffect, useId, useState } from "react";
import { alertsDeviceOn, alertsOff, alertsOn } from "@/app/alerts/actions";
import { iosNeedsInstall, pushAdapterFor } from "@/lib/adapters/push";
import { track } from "@/lib/adapters/analytics/track";
import { notify } from "@/lib/toast";
import { Switch } from "../Switch";
import { AlertsCard, alertsSnoozed, rememberAlertsOn, type AlertsMode } from "./AlertsCard";

const IosInstallSheet = dynamic(() => import("./IosInstallSheet").then((m) => m.IosInstallSheet), { ssr: false });

type State = "loading" | "notSetUp" | "unsupported" | "ios" | "denied" | "on" | "off";

/**
 * S8 · The one Alerts switch, for this phone (top of the updates corner; Profile → Phone alerts for hosts).
 * invite = the corner has something in it: while alerts are off and not snoozed, the switch shows as the
 * "Get a phone alert…?" card instead (same action).
 */
export function AlertsSwitch({
  mode,
  publicKey,
  invite = false,
  host,
  child,
  who = "parent",
}: {
  mode: AlertsMode;
  publicKey: string | null;
  invite?: boolean;
  host?: string | null;
  child?: string | null;
  who?: "parent" | "host";
}) {
  const t = useTranslations("alerts");
  const id = useId();
  const [state, setState] = useState<State>(mode === "off" ? "notSetUp" : "loading");
  const [busy, setBusy] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [asking, setAsking] = useState(false);

  useEffect(() => {
    if (mode === "off") return;
    let live = true;
    (async () => {
      const adapter = pushAdapterFor(mode, publicKey);
      const set = (s: State) => live && setState(s);
      if (!adapter) return set("notSetUp");
      if (iosNeedsInstall()) return set("ios");
      const perm = adapter.permission();
      if (perm === "unsupported") return set("unsupported");
      if (perm === "denied") return set("denied");
      const sub = await adapter.current().catch(() => null);
      const on = !!sub && (await alertsDeviceOn(sub.endpoint).catch(() => false));
      rememberAlertsOn(on);
      set(on ? "on" : "off");
      if (live && !on && invite && !alertsSnoozed()) setAsking(true);
    })();
    return () => {
      live = false;
    };
  }, [mode, publicKey, invite]);

  const flip = async (want: boolean) => {
    const adapter = pushAdapterFor(mode, publicKey);
    if (!adapter || busy) return;
    setBusy(true);
    try {
      if (want) {
        const sub = await adapter.subscribe().catch(() => null);
        if (!sub) {
          if (adapter.permission() === "denied") setState("denied");
          else void notify(t("failed"));
          return;
        }
        const r = await alertsOn(sub);
        if (!r.ok) return void notify(t("failed"));
        rememberAlertsOn(true);
        track("push_enabled");
        setState("on");
        void notify(t("on"));
      } else {
        const sub = await adapter.current().catch(() => null);
        if (sub) {
          const r = await alertsOff(sub.endpoint);
          if (!r.ok) return void notify(t("failed"));
          await adapter.unsubscribe().catch(() => undefined);
        }
        rememberAlertsOn(false);
        setState("off");
        void notify(t("offDone"));
      }
    } finally {
      setBusy(false);
    }
  };

  if (asking && state === "off") {
    return <AlertsCard mode={mode} publicKey={publicKey} who={who} host={host} child={child} onDone={() => setAsking(false)} />;
  }

  const note =
    state === "notSetUp" ? t("notSetUp") : state === "unsupported" ? t("unsupported") : state === "ios" ? t("iosWhy") : state === "denied" ? t("deniedHow") : t(who === "host" ? "switchBodyHost" : "switchBodyParent");

  return (
    <section className="rounded-card bg-surface p-4 shadow-card" data-testid="alerts-switch" data-state={state}>
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p id={`${id}-t`} className="break-words text-body-strong text-ink">{t("switchTitle")}</p>
          <p id={`${id}-d`} className="mt-0.5 break-words text-small text-ink-2">{note}</p>
        </div>
        {(state === "on" || state === "off" || state === "loading") && (
          <Switch checked={state === "on"} onChange={(on) => void flip(on)} labelledBy={`${id}-t`} describedBy={`${id}-d`} disabled={busy || state === "loading"} />
        )}
      </div>
      {state === "ios" && (
        <button
          type="button"
          onClick={() => setSheet(true)}
          className="pressable mt-3 inline-flex min-h-12 w-full items-center justify-center rounded-card bg-brand px-4 text-body font-semibold text-white"
          data-testid="alerts-ios"
        >
          {t("iosFirst")}
        </button>
      )}
      {sheet && <IosInstallSheet open={sheet} onOpenChange={setSheet} />}
    </section>
  );
}
