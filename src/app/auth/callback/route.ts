import { NextResponse, type NextRequest } from "next/server";
import { auth } from "@/lib/auth/account";

/** Google sends people back here with ?code=…; we swap it for a session (PKCE) and continue sign-in. */
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get("code");
  const url = req.nextUrl.clone();
  url.search = "";
  if (!code) {
    url.pathname = "/signin";
    url.searchParams.set("error", "google");
    return NextResponse.redirect(url);
  }
  const res = await auth().exchangeCode(code);
  url.pathname = res.ok ? "/signin/continue" : "/signin";
  if (!res.ok) url.searchParams.set("error", "google");
  return NextResponse.redirect(url);
}
