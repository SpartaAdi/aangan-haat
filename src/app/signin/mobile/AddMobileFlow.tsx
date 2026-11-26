"use client";

import { CodeFlow } from "@/components/aangan/signin/CodeFlow";
import { localAnswers } from "@/lib/onboarding/local";
import { sendAddPhoneCode, skipMobile, verifyAddPhoneCode } from "../actions";

export function AddMobileFlow({ canSkip }: { canSkip: boolean }) {
  return (
    <CodeFlow
      kind="phone"
      send={(phone) => sendAddPhoneCode({ phone })}
      verify={(phone, code) => verifyAddPhoneCode({ phone, code, local: localAnswers() })}
      onSkip={canSkip ? () => skipMobile(localAnswers()) : undefined}
    />
  );
}
