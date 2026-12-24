"use client";

import { Fingerprint } from "lucide-react";
import { useTranslations } from "next-intl";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { passkeyOfferCheck, passkeyRegisterFinish, passkeyRegisterStart } from "@/app/signin/passkey-actions";
import { Button } from "@/components/ui/button";
import { OFFER_SNOOZE_KEY, offerSnoozed } from "@/lib/auth/passkey";
import { track } from "@/lib/adapters/analytics/track";
import { claim, mayAsk, notNow } from "@/lib/prompts/queue";
import { platformPasskeyAvailable, rememberPasskeysHere, reportPasskeyEvent } from "@/lib/passkey/device";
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
 * "Not now" in the last 60 days (R1; after two "Not now" it stops). It never blocks: "Not now" is one tap.
 * Only its two buttons close it: on iPhone the tap that finished the code screen reached the new
 * sheet's backdrop and closed it at once (counted as dismissed), so tap-outside / drag are off,
 * and it opens a moment after Home has settled.
 */
export function PasskeyOffer({ onSettled }: { /** R1: false = it won't ask now, so the next card in line may. */ onSettled?: (shown: boolean) => void }) {
  const t = useTranslations("passkey");
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    void (async () => {
      const no = () => live && onSettled?.(false);
      if (snoozed() || !mayAsk("passkey") || !(await platformPasskeyAvailable())) return no();
      // Let the sign-in navigation and the on-screen keyboard settle first.
      await new Promise((r) => setTimeout(r, 700));
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
      const { show } = await passkeyOfferCheck().catch(() => ({ show: false }));
      if (!live) return;
      // R1: it keeps its moment right after signing in, and takes this visit's one place.
      if (!show || !claim("passkey")) return no();
      setOpen(true);
      track("prompt_shown", { prompt: "passkey", answer: "shown" });
      reportPasskeyEvent("pk_offer_shown");
    })();
    return () => {
      live = false;
    };
  }, [onSettled]);

  const later = () => {
    snooze();
    notNow("passkey");
    track("prompt_shown", { prompt: "passkey", answer: "not_now" });
    reportPasskeyEvent("pk_offer_dismissed");
    setOpen(false);
  };

  const turnOn = async () => {
    reportPasskeyEvent("pk_offer_accepted");
    track("prompt_shown", { prompt: "passkey", answer: "yes" });
    setBusy(true);
    let message = t("offerFailed");
    try {
      const [ceremony, start] = await Promise.all([import("@/lib/passkey/webauthn"), passkeyRegisterStart()]);
      if (start.ok) {
        const made = await ceremony.createPasskey(start.options);
        if (made.ok) {
          const done = await passkeyRegisterFinish({ challengeId: start.challengeId, credential: made.credential });
          if (done.ok) {
            message = t("done");
            rememberPasskeysHere([done.id]);
          }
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
    // Whatever happened, don't ask again for a while (Profile → Alerts → "Add this device" is always there).
    snooze();
    notNow("passkey", false);
    setBusy(false);
    setOpen(false);
    void notify(message);
  };

  if (!open) return null;
  return (
    <BottomSheet
      open={open}
      dismissible={false}
      onOpenChange={() => undefined}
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
