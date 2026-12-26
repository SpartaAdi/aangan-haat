"use client";

import { type ReactNode, type SyntheticEvent, useRef } from "react";
import type { ActionResult } from "@/app/signin/actions";
import { completeAddPhone, completePhoneSignIn } from "@/app/signin/actions";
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
  others?: ReactNode;
};

/**
 * Same screens as S2 (number → 6-digit code); only the SMS delivery changed:
 * the browser asks Firebase to send + check the code, then hands the Firebase ID token to our
 * server, which checks it and opens the normal Supabase session (httpOnly cookies).
 * Firebase's code is fetched only when the person taps into the number box (or taps Send).
 */
export function PhoneTokenFlow({ provider, locale, testMode, purpose, as, next, onSkip, sendFallback, sendNote, others }: Props) {
  const senderRef = useRef<Promise<PhoneSender> | null>(null);
  const wrong = useRef(0);

  const sender = () => {
    senderRef.current ??= loadSender({ provider, locale, testMode });
    return senderRef.current;
  };

  // Download Firebase (~33 KB gz) only once the person starts on the number box: the screen's first
  // load stays inside the 170 KB budget, and the download finishes while they type 10 digits.
  // Not for a tap on Google or email, which stand under the box.
  const warm = (e: SyntheticEvent) => {
    if (e.target instanceof Element && e.target.closest("form")) void sender().catch(() => (senderRef.current = null));
  };

  // Counts only, in the background (a server action here would hold the screen busy for a moment).
  const report = (event: ClientPhoneEvent | null) => {
    if (!event) return;
    try {
      if (!navigator.sendBeacon?.("/api/auth/phone-event", event)) void fetch("/api/auth/phone-event", { method: "POST", body: event, keepalive: true }).catch(() => undefined);
    } catch {
      // best effort
    }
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
    const res = await s.send(phone);
    wrong.current = 0;
    if (res.ok) {
      report("sms_sent");
      return { ok: true };
    }
    report(res.event);
    return { ok: false, reason: res.reason, detail: res.detail };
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
    const done = purpose === "sign_in" ? await completePhoneSignIn({ ...input, as, next }) : await completeAddPhone(input);
    // Whatever the server said, this Firebase sign-in is spent: forget it.
    void s.discard();
    return done;
  };

  return (
    <div onFocusCapture={warm} onPointerDownCapture={warm}>
      <CodeFlow kind="phone" send={send} verify={verify} onSkip={onSkip} sendFallback={sendFallback} sendNote={sendNote} others={others} />
    </div>
  );
}
