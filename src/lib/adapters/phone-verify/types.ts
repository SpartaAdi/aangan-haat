/**
 * SmsAdapter (VerifyNow rollback path, PHONE_VERIFY_PROVIDER=verifynow; delete in S12) — sends a one-time code by SMS and checks what the person typed.
 *
 * Why the provider checks the code (not Supabase): Message Central VerifyNow generates its own code
 * and has no way to send one we supply (its Send API takes only number, flow type and code length;
 * sending our own text would need our own DLT registration). So the provider sends + verifies, and
 * src/lib/auth/sms-bridge.ts turns a provider "yes" into a normal Supabase phone session.
 */
export type SmsSendResult = { ok: true; ref: string } | { ok: false; reason: "rate_limited" | "error" };
export type SmsVerifyResult = "ok" | "wrong_code" | "expired" | "too_many" | "error";

export interface SmsAdapter {
  readonly name: "verifynow" | "fake";
  /** phone = 12 digits, 91XXXXXXXXXX. Returns the provider's reference for this code. */
  send(phone: string): Promise<SmsSendResult>;
  verify(phone: string, ref: string, code: string): Promise<SmsVerifyResult>;
}
