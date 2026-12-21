/**
 * How to sign in a test person (S-TEST, 21 Dec 2026)
 * 1. A test whose subject is NOT sign-in, consent, onboarding or re-accept: `fastSignIn(browser, baseURL!, first, last, asHost)`: same arguments as `signedIn`.
 *    It makes a fresh account through the local auth admin API and puts a real session in the browser: no screens.
 * 2. A test whose subject IS sign-in (the sign-in, consent, passkey, onboarding, re-accept, CSP sign-in and admin
 *    tests): keep `signedIn` / `signInWithMobile` / `emailCode`, so the real screens stay tested.
 * 3. Both return the same Person ({ context, page, mobile, id }); the person lands where the UI sign-in lands.
 * 4. It runs only against the LOCAL Supabase (refuses any other SUPABASE_URL), so it can never touch Preview or Production.
 *
 * The account ends in the same state a UI phone sign-in leaves: phone confirmed, no email, provider "phone", sign-in
 * method "otp", full name, consent rows at the current wording (18+, Terms + Privacy, alerts off, as `nameAndConsent`
 * ticks), language + "welcome seen" + text-size cookies. Writes go through the person's own session (RLS applies),
 * like the app's saveName / saveConsent / completeSignIn. Nothing here ships: test code only.
 */
import { createClient } from "@supabase/supabase-js";
import { createServerClient } from "@supabase/ssr";
import type { Browser } from "@playwright/test";
import { localEnv, randomMobile, returning, settled } from "./helpers";
import { sql, uuid, type Person } from "./phone-helpers";
import { assertLocalSupabase } from "./fast-signin-guard";

/** Must match src/lib/consent.ts (CONSENT_VERSION = LEGAL_VERSION); the equivalence test fails if it drifts. */
import { CONSENT_VERSION } from "../../src/lib/consent";

/** Same arguments as `signedIn` (so a call site changes by one word), plus an optional language and a chosen mobile. */
export async function fastSignIn(browser: Browser, baseURL: string, first: string, last: string, asHost = false, o: { locale?: "en" | "hi"; mobile?: string } = {}): Promise<Person> {
  const env = localEnv();
  const url = assertLocalSupabase(env.SUPABASE_URL);
  const admin = createClient(url, env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false, autoRefreshToken: false } });
  const mobile = o.mobile ?? randomMobile();
  // A throwaway email only to mint the session (the admin API has no "sign in as" for a phone); removed below.
  const email = `fast-${mobile}-${Date.now()}@e2e.invalid`;
  const created = await admin.auth.admin.createUser({ phone: `91${mobile}`, phone_confirm: true, email, email_confirm: true });
  if (created.error || !created.data.user) throw new Error(`fastSignIn create: ${created.error?.message}`);
  const id = uuid(created.data.user.id);
  const link = await admin.auth.admin.generateLink({ type: "magiclink", email });
  if (link.error) throw new Error(`fastSignIn link: ${link.error.message}`);

  const jar = new Map<string, string>();
  const user = createServerClient(url, env.SUPABASE_PUBLISHABLE_KEY!, {
    cookies: {
      getAll: () => [...jar].map(([name, value]) => ({ name, value })),
      setAll: (list) => {
        for (const c of list) {
          if (c.value) jar.set(c.name, c.value);
          else jar.delete(c.name);
        }
      },
    },
    auth: { flowType: "pkce" },
  });
  const verified = await user.auth.verifyOtp({ token_hash: link.data.properties.hashed_token, type: "magiclink" });
  if (verified.error) throw new Error(`fastSignIn verify: ${verified.error.message}`);
  // Back to a phone-only account, as SMS sign-in leaves it; the refresh puts that into the session's token.
  sql(
    `delete from auth.identities where user_id = '${id}' and provider = 'email';
     update auth.users set email = null, email_confirmed_at = null,
       raw_app_meta_data = '{"provider":"phone","providers":["phone"]}' where id = '${id}';`,
  );
  const refreshed = await user.auth.refreshSession();
  if (refreshed.error) throw new Error(`fastSignIn refresh: ${refreshed.error.message}`);

  const locale = o.locale ?? "en";
  const fullName = [first, last].map((s) => s.trim()).filter(Boolean).join(" ");
  const named = await user.from("profile").update({ full_name: fullName, locale }).eq("id", id);
  if (named.error) throw new Error(`fastSignIn name: ${named.error.message}`);
  const row = (purpose: string, granted: boolean) => ({ purpose, granted, text_version: CONSENT_VERSION, locale });
  const agreed = await user.from("consent").insert([row("adult_declaration", true), row("terms_privacy", true), row("alerts", false)]);
  if (agreed.error) throw new Error(`fastSignIn consent: ${agreed.error.message}`);

  const context = await browser.newContext();
  await returning(context, baseURL, locale);
  await context.addCookies([
    ...[...jar].map(([name, value]) => ({ name, value, url: baseURL, httpOnly: true, sameSite: "Lax" as const })),
    { name: "aangan_text", value: "normal", url: baseURL },
  ]);
  const page = await context.newPage();
  // Where the UI sign-in lands: a host with nowhere else to go starts her page; a resident goes Home.
  await page.goto(asHost ? "/onboarding/host" : "/");
  await settled(page);
  return { context, page, mobile, id };
}
