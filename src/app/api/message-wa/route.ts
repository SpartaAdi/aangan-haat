import { NextResponse, type NextRequest } from "next/server";
import { whatsappMessaging } from "@/lib/adapters/messaging";
import { createSupabaseServer } from "@/lib/supabase/server";

const UUID = /^[0-9a-f-]{36}$/i;

/**
 * S8 · "Send on WhatsApp" for one parent who isn't on Aangan: a plain link the host taps. Only now does that
 * parent's number leave the database (message_whatsapp_tap: the sender's own message only), straight into a
 * redirect to WhatsApp with the message filled in — it is never in the page. Marks the row as tapped.
 */
export async function GET(req: NextRequest) {
  const m = req.nextUrl.searchParams.get("m") ?? "";
  const e = req.nextUrl.searchParams.get("e") ?? "";
  const back = new URL("/host/message?wa=gone", req.nextUrl.origin);
  if (!UUID.test(m) || !UUID.test(e)) return NextResponse.redirect(back, 303);
  try {
    const supabase = await createSupabaseServer();
    const { data, error } = await supabase.rpc("message_whatsapp_tap", { p_message: m, p_enrollment: e });
    const r = data as { phone?: string; text?: string } | null;
    if (error || !r?.phone || !r.text) return NextResponse.redirect(back, 303);
    return NextResponse.redirect(whatsappMessaging.whatsappLink(r.text, r.phone), { status: 303, headers: { "cache-control": "no-store", "referrer-policy": "no-referrer" } });
  } catch {
    return NextResponse.redirect(back, 303);
  }
}
