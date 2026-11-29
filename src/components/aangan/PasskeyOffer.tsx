"use client";

import { Fingerprint } from "lucide-react";
import { useTranslations } from "next-intl";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { passkeyOfferCheck, passkeyRegisterFinish, passkeyRegisterStart } from "@/app/signin/passkey-actions";
import { Button } from "@/components/ui/button";
import { OFFER_SNOOZE_KEY, offerSnoozed } from "@/lib/auth/passkey";
import { platformPasskeyAvailable, reportPasskeyEvent } from "@/lib/passkey/device";
import { notify } from "@/lib/toast";

// The sheet (Vaul) downloads only if the offer is actually going to show.
const BottomSheet = dynamic(() => import("./BottomSheet").then((m) => m.BottomSheet), { ssr: false });

function snoozed(): boolean {
  try {
    return offerSnoozed(localStorage.getItem(OFFER_SNOOZE_KEY));
  } catch {
    return false;
  }
}
function snooze() {
  try {
    localStorage.setItem(OFFER_SNOOZE_KEY, String(Date.now()));
  } catch {
    // private mode: it may ask again next time, which is fine
  }
}

/**
 * "Sign in with Face ID or fingerprint next time?" (S2b). Rendered by the server only for a
 * signed-in, fully onboarded person the PASSKEYS flag allows, on a browser without the device hint.
 * It opens only if: the device can hold a passkey, the person has none yet, and they didn't tap
 * "Not now" in the last 30 days. It never blocks: closing it in any way = "Not now".
 */
export function PasskeyOffer() {
  const t = useTranslations("passkey");
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    void (async () => {
      if (snoozed() || !(await platformPasskeyAvailable())) return;
      const { show } = await passkeyOfferCheck().catch(() => ({ show: false }));
      if (!live || !show) return;
      setOpen(true);
      reportPasskeyEvent("pk_offer_shown");
    })();
    return () => {
      live = false;
    };
  }, []);

  const later = () => {
    snooze();
    reportPasskeyEvent("pk_offer_dismissed");
    setOpen(false);
  };

  const turnOn = async () => {
    reportPasskeyEvent("pk_offer_accepted");
    setBusy(true);
    let message = t("offerFailed");
    try {
      const [ceremony, start] = await Promise.all([import("@/lib/passkey/webauthn"), passkeyRegisterStart()]);
      if (start.ok) {
        const made = await ceremony.createPasskey(start.options);
        if (made.ok) {
          const done = await passkeyRegisterFinish({ challengeId: start.challengeId, credential: made.credential });
          if (done.ok) message = t("done");
          else if (done.reason === "already") message = t("already");
        } else {
          reportPasskeyEvent("pk_register_failed");
          if (made.reason === "cancelled") message = t("cancelled");
          else if (made.reason === "already") message = t("already");
        }
      }
    } catch {
      // falls through to "Couldn't turn it on…"
    }
    // Whatever happened, don't ask again for 30 days (Profile → "Add this device" is always there).
    snooze();
    setBusy(false);
    setOpen(false);
    void notify(message);
  };

  if (!open) return null;
  return (
    <BottomSheet
      open={open}
      onOpenChange={(o) => {
        if (!o && !busy) later();
      }}
      title={t("offerTitle")}
      description={t("offerBody")}
      footer={
        <div className="space-y-2 pb-3">
          <Button onClick={turnOn} disabled={busy} aria-busy={busy}>
            <Fingerprint aria-hidden />
            {busy ? t("adding") : t("offerOn")}
          </Button>
          <Button variant="ghost" onClick={later} disabled={busy}>
            {t("offerLater")}
          </Button>
        </div>
      }
    >
      <p className="text-small text-ink-2">{t("offerCodes")}</p>
    </BottomSheet>
  );
}
