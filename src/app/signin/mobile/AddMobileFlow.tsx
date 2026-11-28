"use client";

import type { ReactNode } from "react";
import { CodeFlow } from "@/components/aangan/signin/CodeFlow";
import { PhoneTokenFlow } from "@/components/aangan/signin/PhoneTokenFlow";
import { localAnswers } from "@/lib/onboarding/local";
import type { SenderOptions } from "@/lib/phone/types";
import { sendAddPhoneCode, skipMobile, verifyAddPhoneCode } from "../actions";

type Props = {
  canSkip: boolean;
  screen: SenderOptions & { server: boolean };
  sendFallback: ReactNode;
  sendNote?: ReactNode;
};

export function AddMobileFlow({ canSkip, screen, sendFallback, sendNote }: Props) {
  const onSkip = canSkip ? () => skipMobile(localAnswers()) : undefined;
  if (!screen.server) {
    return (
      <PhoneTokenFlow
        purpose="add_phone"
        provider={screen.provider}
        locale={screen.locale}
        testMode={screen.testMode}
        onSkip={onSkip}
        sendFallback={sendFallback}
        sendNote={sendNote}
      />
    );
  }
  // VerifyNow rollback (PHONE_VERIFY_PROVIDER=verifynow); delete in S12.
  return (
    <CodeFlow
      kind="phone"
      send={(phone) => sendAddPhoneCode({ phone })}
      verify={(phone, code) => verifyAddPhoneCode({ phone, code, local: localAnswers() })}
      onSkip={onSkip}
    />
  );
}
