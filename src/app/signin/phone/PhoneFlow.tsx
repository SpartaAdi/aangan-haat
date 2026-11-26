"use client";

import { CodeFlow } from "@/components/aangan/signin/CodeFlow";
import { localAnswers } from "@/lib/onboarding/local";
import { sendPhoneCode, verifyPhoneCode } from "../actions";

export function PhoneFlow({ as, next }: { as: string; next: string }) {
  return <CodeFlow kind="phone" send={(phone) => sendPhoneCode({ phone, as, next })} verify={(phone, code) => verifyPhoneCode({ phone, code, local: localAnswers() })} />;
}
