"use client";

import type { ReactNode } from "react";
import { PhoneTokenFlow } from "@/components/aangan/signin/PhoneTokenFlow";
import { localAnswers } from "@/lib/onboarding/local";
import type { SenderOptions } from "@/lib/phone/types";
import { skipMobile } from "../actions";

type Props = {
  canSkip: boolean;
  screen: SenderOptions;
  sendFallback: ReactNode;
  sendNote?: ReactNode;
};

export function AddMobileFlow({ canSkip, screen, sendFallback, sendNote }: Props) {
  const onSkip = canSkip ? () => skipMobile(localAnswers()) : undefined;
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
