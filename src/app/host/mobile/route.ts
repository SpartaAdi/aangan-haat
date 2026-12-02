import { NextResponse, type NextRequest } from "next/server";
import { INTENT_COOKIE } from "@/lib/auth/flow";

export const dynamic = "force-dynamic";

/**
 * Checklist → "Add your mobile number": opens the existing add-mobile screen as a host (hosts must
 * have a confirmed mobile: neighbours reach them on WhatsApp), then comes back to /host.
 */
export function GET(req: NextRequest) {
  const url = req.nextUrl.clone();
  url.pathname = "/signin/mobile";
  url.search = "";
  const res = NextResponse.redirect(url);
  const secure = req.headers.get("x-forwarded-proto") === "https" || req.nextUrl.protocol === "https:";
  res.cookies.set(INTENT_COOKIE, JSON.stringify({ as: "host", next: "/host" }), { path: "/", sameSite: "lax", secure, httpOnly: true, maxAge: 60 * 60 });
  return res;
}
