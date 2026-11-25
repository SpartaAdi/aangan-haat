import { isLocalSupabase, supabaseConfig } from "@/lib/supabase/config";
import { FakeSmsAdapter } from "./fake";
import type { SmsAdapter } from "./types";
import { VerifyNowSmsAdapter } from "./verifynow";

export type { SmsAdapter, SmsSendResult, SmsVerifyResult } from "./types";
export { FakeSmsAdapter, FAKE_SMS_CODE } from "./fake";
export { VerifyNowSmsAdapter } from "./verifynow";

let cached: SmsAdapter | null = null;

/**
 * VerifyNow when its keys are set. The fake (code 123456) is allowed ONLY against a local Supabase,
 * so a preview or production build can never accept a fake code for a real number.
 */
export function getSmsAdapter(env: NodeJS.ProcessEnv = process.env): SmsAdapter {
  if (cached && env === process.env) return cached;
  const customerId = env.MESSAGE_CENTRAL_CUSTOMER_ID;
  const key = env.MESSAGE_CENTRAL_KEY;
  let adapter: SmsAdapter;
  if (customerId && key) adapter = new VerifyNowSmsAdapter(customerId, key);
  else if (isLocalSupabase(supabaseConfig(env)?.url)) adapter = new FakeSmsAdapter();
  else throw new Error("SMS is not configured: set MESSAGE_CENTRAL_CUSTOMER_ID and MESSAGE_CENTRAL_KEY");
  if (env === process.env) cached = adapter;
  return adapter;
}
