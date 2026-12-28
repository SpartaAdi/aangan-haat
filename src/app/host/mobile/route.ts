import { NextResponse, type NextRequest } from "next/server";
import { INTENT_COOKIE, safeNext } from "@/lib/auth/flow";

export const dynamic = "force-dynamic";

/**
 * Checklist → "Add your mobile number": opens the existing add-mobile screen as a host (hosts must
 * have a confirmed mobile: neighbours reach them on WhatsApp), then comes back to /host, or (R4a) to set-up.
 */
export function GET(req: NextRequest) {
  const next = safeNext(req.nextUrl.searchParams.get("next"), "/host");
  const url = req.nextUrl.clone();
  url.pathname = "/signin/mobile";
  url.search = "";
  const res = NextResponse.redirect(url);
  const secure = req.headers.get("x-forwarded-proto") === "https" || req.nextUrl.protocol === "https:";
  res.cookies.set(INTENT_COOKIE, JSON.stringify({ as: "host", next }), { path: "/", sameSite: "lax", secure, httpOnly: true, maxAge: 60 * 60 });
  return res;
}
