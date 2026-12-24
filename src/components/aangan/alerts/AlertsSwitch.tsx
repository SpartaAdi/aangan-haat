"use client";

import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import { useEffect, useId, useState } from "react";
import { alertsDeviceState, alertsOff, alertsOn, sendTestAlert, type TestAlertResult } from "@/app/alerts/actions";
import { iosNeedsInstall, pushAdapterFor } from "@/lib/adapters/push";
import { track } from "@/lib/adapters/analytics/track";
import { mayAsk } from "@/lib/prompts/queue";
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
  const [other, setOther] = useState(false);
  // S10c Part D: what the test alert's push service answered (null = no test yet).
  const [test, setTest] = useState<TestAlertResult | null>(null);
  // Push fix (14 Dec): the subscription was renewed before the test (it was made with an older key).
  const [renewed, setRenewed] = useState(false);

  // Push fix: the test alert reached this phone while the app is open (iPhone may hide the banner): say so here.
  useEffect(() => {
    if (mode === "off" || typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
    const onMessage = (e: MessageEvent) => {
      const d = e.data as { type?: string; tag?: string } | null;
      if (d?.type === "aangan-push" && d.tag === "aangan-test") void notify(t("testArrived"));
    };
    navigator.serviceWorker.addEventListener("message", onMessage);
    return () => navigator.serviceWorker.removeEventListener("message", onMessage);
  }, [mode, t]);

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
      const device = sub ? await alertsDeviceState(sub.endpoint).catch(() => "off" as const) : "off";
      const on = device === "on";
      rememberAlertsOn(on);
      set(on ? "on" : "off");
      // S10c: this phone's alerts belong to another account signed in here before.
      if (live) setOther(device === "other");
      if (live && !on && invite && !alertsSnoozed() && mayAsk("alerts")) setAsking(true);
    })();
    return () => {
      live = false;
    };
  }, [mode, publicKey, invite]);

  const runTest = async () => {
    const adapter = pushAdapterFor(mode, publicKey);
    if (!adapter || busy) return;
    setBusy(true);
    try {
      let sub = await adapter.current().catch(() => null);
      // Made with an older key: the push service refuses it. Move this phone to a fresh sign-up first.
      if (sub && (await adapter.stale().catch(() => false))) {
        await alertsOff(sub.endpoint).catch(() => undefined);
        await adapter.unsubscribe().catch(() => undefined);
        const fresh = await adapter.subscribe().catch(() => null);
        const saved = fresh ? await alertsOn(fresh).catch(() => ({ ok: false }) as const) : null;
        sub = saved?.ok ? fresh : null;
        setRenewed(!!sub);
      } else setRenewed(false);
      const r: TestAlertResult = sub ? await sendTestAlert(sub.endpoint).catch(() => ({ ok: false, problem: "failed" }) as const) : { ok: false, problem: "not_on" };
      setTest(r);
      if (!r.ok && (r.problem === "gone" || r.problem === "not_on")) setState("off");
    } finally {
      setBusy(false);
    }
  };
  const testLine = !test
    ? null
    : test.ok
      ? t("testSent")
      : test.problem === "refused"
        ? test.reason
          ? t("testRefusedWhy", { code: String(test.code ?? "?"), reason: test.reason })
          : t("testRefused", { code: String(test.code ?? "?") })
        : test.problem === "gone" || test.problem === "not_on"
          ? t("testGone")
          : test.problem === "limit"
            ? t("testLimit")
            : t("failed");
  // Push fix: what the server found about its own setup, after a refusal. Words only, never a key.
  const testDetails = !test || test.ok || test.problem !== "refused"
    ? []
    : [
        test.keys === "match" ? t("testKeysMatch") : test.keys === "mismatch" ? t("testKeysMismatch") : test.keys ? t("testKeysUnknown") : null,
        test.subject === "replaced" ? t("testSubjectReplaced") : null,
      ].filter((x): x is string => !!x);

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
        setOther(false);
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
        setTest(null);
        setRenewed(false);
        setState("off");
        void notify(t("offDone"));
      }
    } finally {
      setBusy(false);
    }
  };

  if (asking && state === "off") {
    return <AlertsCard mode={mode} publicKey={publicKey} who={who} host={host} child={child} onDone={() => setAsking(false)} onSettled={(shown) => shown || setAsking(false)} />;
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
      {state === "off" && other && (
        <p className="mt-2 break-words text-small text-ink-2" data-testid="alerts-other">
          {t("otherAccount")}
        </p>
      )}
      {state === "on" && (
        <button
          type="button"
          onClick={() => void runTest()}
          disabled={busy}
          className="pressable mt-3 inline-flex min-h-11 items-center text-body font-semibold text-brand underline underline-offset-4"
          data-testid="alerts-test"
        >
          {t("testSend")}
        </button>
      )}
      {testLine && (
        <p role="status" className={`mt-1 break-words text-small ${test?.ok ? "text-success-ink" : "text-danger"}`} data-testid="alerts-test-result">
          {testLine}
        </p>
      )}
      {test && renewed && (
        <p className="mt-1 break-words text-small text-ink-2" data-testid="alerts-test-renewed">
          {t("testRenewed")}
        </p>
      )}
      {testDetails.map((line) => (
        <p key={line} className="mt-1 break-words text-small text-ink-2" data-testid="alerts-test-detail">
          {line}
        </p>
      ))}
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
