import { NextResponse } from "next/server";
import { isClientPhoneEvent } from "@/lib/auth/phone-events";
import { allow, clientIp, countEvent } from "@/lib/auth/phone-guard";
import { supabaseConfig } from "@/lib/supabase/config";

/**
 * Browser-side Firebase outcomes (sent, blocked, quota…) as DAILY COUNTS ONLY. Sent with
 * navigator.sendBeacon so it never holds up the screen. Body = the event name, nothing else.
 * Per-IP throttled; unknown names are dropped. Always 204 (nothing to learn by probing).
 */
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const event = (await req.text().catch(() => "")).trim().slice(0, 40);
  if (isClientPhoneEvent(event) && supabaseConfig()) {
    try {
      if (await allow("event_ip", `ip:${clientIp(req.headers)}`, 60, 3600)) await countEvent(event);
    } catch {
      // counts are best-effort
    }
  }
  return new NextResponse(null, { status: 204 });
}
