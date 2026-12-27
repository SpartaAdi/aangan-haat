import { NextResponse, type NextRequest } from "next/server";
import { auth } from "@/lib/auth/account";
import { GOOGLE_HINT_COOKIE } from "@/lib/auth/flow";
import { SCREENS_COOKIE, screensMark } from "@/lib/saved-screens";

/**
 * Google sends people back here with ?code=… (or ?error=… if Google refused); we swap the code for
 * a session (PKCE) and continue sign-in. On failure, a short reason code goes to the sign-in page
 * (shown small, for support) and to the server log. Never the code, tokens or personal data.
 */
export const dynamic = "force-dynamic";

const SAFE = /^[a-z0-9_]{1,40}$/;

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  const code = q.get("code");
  const url = req.nextUrl.clone();
  url.search = "";
  url.pathname = "/signin";

  let why: string | null = null;
  if (!code) {
    const providerError = (q.get("error_code") ?? q.get("error") ?? "no_code").toLowerCase();
    why = SAFE.test(providerError) ? providerError : "provider_error";
  } else {
    const hasVerifier = req.cookies.getAll().some((c) => c.name.endsWith("-auth-token-code-verifier"));
    const res = await auth().exchangeCode(code);
    if (!res.ok) why = hasVerifier ? `x_${res.detail ?? res.reason}`.slice(0, 40) : "verifier_missing";
  }

  if (why) {
    console.warn(`[auth/callback] google sign-in failed: ${why}`);
    url.searchParams.set("error", "google");
    url.searchParams.set("why", why);
    return NextResponse.redirect(url);
  }
  url.pathname = "/signin/continue";
  const out = NextResponse.redirect(url);
  const secure = req.headers.get("x-forwarded-proto") === "https" || req.nextUrl.protocol === "https:";
  // R3a: next time Google stands first on this phone.
  out.cookies.set(GOOGLE_HINT_COOKIE, "1", { path: "/", sameSite: "lax", secure, httpOnly: true, maxAge: 60 * 60 * 24 * 400 });
  out.cookies.set(SCREENS_COOKIE, "1", screensMark(secure)); // R3b: the saved screens of the person before go
  return out;
}
