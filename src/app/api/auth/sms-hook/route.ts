import { NextResponse } from "next/server";
import { getSmsAdapter } from "@/lib/adapters/sms";
import { stashChallenge, type ChallengeKind } from "@/lib/auth/sms-bridge";
import { verifyWebhook } from "@/lib/auth/webhook";

/**
 * Supabase Auth "Send SMS" hook. Supabase calls this instead of an SMS provider whenever someone
 * asks for a phone code (sign-in, or adding a number to an account).
 * 1. Check the Standard Webhooks signature (secret shared with the Supabase dashboard).
 * 2. Ask VerifyNow to text the person its own code.
 * 3. Keep Supabase's code (encrypted, ≤10 min) so the server can finish the sign-in once VerifyNow says yes.
 * Never logs numbers or codes.
 */
export const dynamic = "force-dynamic";

// Shape sent by Supabase Auth: sms.phone is the number to text; user.new_phone is set while a
// number is being added to an existing account.
type HookPayload = {
  user?: { phone?: string; new_phone?: string };
  sms?: { otp?: string; phone?: string };
};

const fail = (status: number, message: string) => NextResponse.json({ error: { http_code: status, message } }, { status });

export async function POST(req: Request) {
  const secret = process.env.SEND_SMS_HOOK_SECRET ?? "";
  const body = await req.text();
  const ok = verifyWebhook(
    secret,
    { id: req.headers.get("webhook-id"), timestamp: req.headers.get("webhook-timestamp"), signature: req.headers.get("webhook-signature") },
    body,
  );
  if (!ok) return fail(401, "invalid signature");

  let payload: HookPayload;
  try {
    payload = JSON.parse(body) as HookPayload;
  } catch {
    return fail(400, "bad payload");
  }
  const otp = payload.sms?.otp;
  const digits = (v: string | undefined) => (v ?? "").replace(/\D/g, "");
  const phone = digits(payload.sms?.phone) || digits(payload.user?.phone);
  const kind: ChallengeKind = phone && digits(payload.user?.new_phone) === phone ? "phone_change" : "sms";
  if (!otp || !/^91[6-9]\d{9}$/.test(phone)) return fail(400, "only Indian mobile numbers are supported");

  const sms = getSmsAdapter();
  const sent = await sms.send(phone);
  if (!sent.ok) return fail(sent.reason === "rate_limited" ? 429 : 502, sent.reason === "rate_limited" ? "sms rate limited" : "sms send failed");

  await stashChallenge(phone, kind, otp, sent.ref);
  return NextResponse.json({});
}
