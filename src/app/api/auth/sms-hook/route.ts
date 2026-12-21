import { NextResponse } from "next/server";
import { stashChallenge, takeExpected, TOKEN_REF, type ChallengeKind } from "@/lib/auth/sms-bridge";
import { verifyWebhook } from "@/lib/auth/webhook";

/**
 * Supabase Auth "Send SMS" hook. Supabase calls this instead of an SMS provider whenever someone
 * asks for a phone code (sign-in, or adding a number to an account).
 * 1. Check the Standard Webhooks signature (secret shared with the Supabase dashboard).
 * 2. SEND NOTHING. The person already got Firebase's SMS in the browser; the server asked Supabase for
 *    this code only after checking the Firebase token (bridgePhone). (The VerifyNow path went in S12b.)
 * 3. Keep Supabase's code (encrypted, ≤10 min, single use) for the server to finish the sign-in, but only when
 *    this server asked for it in the last 30 s (S12b F2/F3). A code someone asked Supabase for directly is refused.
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

  if (!(await takeExpected(phone, kind))) return fail(403, "not requested by Aangan");
  await stashChallenge(phone, kind, otp, TOKEN_REF);
  return NextResponse.json({});
}
