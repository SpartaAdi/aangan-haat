"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { alertsOff } from "@/app/alerts/actions";
import { updateChoice } from "@/app/signin/actions";
import type { AlertsMode } from "@/components/aangan/alerts/AlertsCard";
import { slowGuard, useSlowWords } from "@/lib/slow";
import { notify } from "@/lib/toast";

/**
 * S10e Part C4 · "Stop all alerts", under More in Settings › Alerts. Records the Alerts choice as off (every phone
 * stops: alerts go only to people whose choice is on) and takes this phone off too. The one switch above stays the
 * everyday control (on = choice on + this phone; off = this phone only). Push code loads only on tap.
 */
export function StopAllAlerts({ mode, publicKey }: { mode: AlertsMode; publicKey: string | null }) {
  const t = useTranslations("alerts");
  const slow = useSlowWords();
  const [busy, setBusy] = useState(false);
  const stop = async () => {
    setBusy(true);
    try {
      const r = await slowGuard(updateChoice({ purpose: "alerts", granted: false }), slow).catch(() => ({ ok: false as const }));
      if (!r.ok) return void notify(t("failed"));
      const [{ pushAdapterFor }, { rememberAlertsOn }] = await Promise.all([import(/* webpackChunkName: "alerts" */ "@/lib/adapters/push"), import(/* webpackChunkName: "alerts" */ "@/components/aangan/alerts/AlertsCard")]);
      const adapter = pushAdapterFor(mode, publicKey);
      const sub = adapter ? await adapter.current().catch(() => null) : null;
      if (adapter && sub) {
        await alertsOff(sub.endpoint).catch(() => undefined);
        await adapter.unsubscribe().catch(() => undefined);
      }
      rememberAlertsOn(false);
      void notify(t("stoppedAll"));
      // The switch above reads this phone again.
      window.setTimeout(() => window.location.reload(), 600);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="space-y-1">
      <button
        type="button"
        disabled={busy}
        aria-busy={busy}
        onClick={() => void stop()}
        className="pressable inline-flex min-h-11 items-center text-body font-semibold text-danger underline underline-offset-4 disabled:opacity-60"
        data-testid="alerts-stop-all"
      >
        {t("stopAll")}
      </button>
      <p className="break-words text-small text-ink-2">{t("stopAllBody")}</p>
    </div>
  );
}
