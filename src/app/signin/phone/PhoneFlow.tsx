"use client";

import { CodeFlow } from "@/components/aangan/signin/CodeFlow";
import { sendPhoneCode, verifyPhoneCode } from "../actions";

export function PhoneFlow({ as, next }: { as: string; next: string }) {
  return <CodeFlow kind="phone" send={(phone) => sendPhoneCode({ phone, as, next })} verify={(phone, code) => verifyPhoneCode({ phone, code })} />;
}
