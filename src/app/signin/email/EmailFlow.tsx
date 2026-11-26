"use client";

import { CodeFlow } from "@/components/aangan/signin/CodeFlow";
import { localAnswers } from "@/lib/onboarding/local";
import { sendEmailCode, verifyEmailCode } from "../actions";

export function EmailFlow({ as, next }: { as: string; next: string }) {
  return <CodeFlow kind="email" send={(email) => sendEmailCode({ email, as, next })} verify={(email, code) => verifyEmailCode({ email, code, local: localAnswers() })} />;
}
