"use client";

import { type ReactNode, useEffect, useRef } from "react";
import type { ActionResult } from "@/app/signin/actions";
import { completeAddPhone, completePhoneSignIn, reportPhoneEvent, startPhoneSignIn } from "@/app/signin/actions";
import type { ClientPhoneEvent } from "@/lib/auth/phone-events";
import { localAnswers } from "@/lib/onboarding/local";
import { loadSender } from "@/lib/phone/load";
import type { PhoneSender, SenderOptions } from "@/lib/phone/types";
import { normalizeIndianMobile } from "@/lib/rules/links";
import { CodeFlow } from "./CodeFlow";

/** After this many wrong codes the screen asks for a new code (Firebase also limits tries itself). */
const MAX_WRONG = 5;

type Props = SenderOptions & {
  purpose: "sign_in" | "add_phone";
  as?: string;
  next?: string;
  onSkip?: () => Promise<ActionResult>;
  sendFallback: ReactNode;
  sendNote?: ReactNode;
};

/**
 * Same screens as S2 (number → 6-digit code); only the SMS delivery changed:
 * the browser asks Firebase to send + check the code, then hands the Firebase ID token to our
 * server, which checks it and opens the normal Supabase session (httpOnly cookies).
 * Firebase's code is fetched in the background once this screen is open, never before.
 */
export function PhoneTokenFlow({ provider, locale, testMode, purpose, as, next, onSkip, sendFallback, sendNote }: Props) {
  const senderRef = useRef<Promise<PhoneSender> | null>(null);
  const wrong = useRef(0);

  const sender = () => {
    senderRef.current ??= loadSender({ provider, locale, testMode });
    return senderRef.current;
  };

  useEffect(() => {
    // Warm up after the screen is idle, so tapping "Send" doesn't wait for the download.
    const w = window as Window & { requestIdleCallback?: (cb: () => void) => number };
    const go = () => void sender().catch(() => (senderRef.current = null));
    if (w.requestIdleCallback) w.requestIdleCallback(go);
    else window.setTimeout(go, 300);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- load once per screen
  }, []);

  const report = (event: ClientPhoneEvent | null) => {
    if (event) void reportPhoneEvent(event).catch(() => undefined);
  };

  const send = async (raw: string): Promise<ActionResult> => {
    const phone = normalizeIndianMobile(raw);
    if (!phone) return { ok: false, reason: "invalid_input" };
    let s: PhoneSender;
    try {
      s = await sender();
    } catch {
      senderRef.current = null;
      report("send_network");
      return { ok: false, reason: "send_failed" };
    }
    const [res] = await Promise.all([s.send(phone), purpose === "sign_in" ? startPhoneSignIn({ as, next }).catch(() => null) : null]);
    wrong.current = 0;
    if (res.ok) {
      report("sms_sent");
      return { ok: true };
    }
    report(res.event);
    return { ok: false, reason: res.reason };
  };

  const verify = async (raw: string, code: string): Promise<ActionResult> => {
    const phone = normalizeIndianMobile(raw);
    if (!phone) return { ok: false, reason: "invalid_input" };
    const s = await sender();
    const res = await s.confirm(code);
    if (!res.ok) {
      if (res.reason === "wrong_code" && ++wrong.current >= MAX_WRONG) {
        report("code_limit");
        await s.discard();
        return { ok: false, reason: "expired" };
      }
      report(res.event);
      return { ok: false, reason: res.reason };
    }
    const input = { idToken: res.idToken, phone, local: localAnswers() };
    const done = purpose === "sign_in" ? await completePhoneSignIn(input) : await completeAddPhone(input);
    // Whatever the server said, this Firebase sign-in is spent: forget it.
    void s.discard();
    return done;
  };

  return <CodeFlow kind="phone" send={send} verify={verify} onSkip={onSkip} sendFallback={sendFallback} sendNote={sendNote} />;
}
