import type { SmsAdapter, SmsSendResult, SmsVerifyResult } from "./types";

/** Dev/CI only (local Supabase). Sends nothing; the code is always FAKE_SMS_CODE. */
export const FAKE_SMS_CODE = "123456";

export class FakeSmsAdapter implements SmsAdapter {
  readonly name = "fake" as const;
  readonly sent: string[] = [];
  async send(phone: string): Promise<SmsSendResult> {
    this.sent.push(phone);
    return { ok: true, ref: `fake-${Date.now()}` };
  }
  async verify(_phone: string, _ref: string, code: string): Promise<SmsVerifyResult> {
    return code === FAKE_SMS_CODE ? "ok" : "wrong_code";
  }
}
