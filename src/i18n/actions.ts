"use server";

import { cookies, headers } from "next/headers";
import { LOCALE_COOKIE, LOCALE_COOKIE_MAX_AGE, isLocale } from "./config";

/** Saves the language choice in a cookie. The caller refreshes the page to re-render. */
export async function setLocale(locale: string): Promise<void> {
  if (!isLocale(locale)) return;
  const h = await headers();
  // Secure only over HTTPS: Safari/WebKit drops Secure cookies on plain http (e.g. localhost),
  // which would make the language switch silently fail there.
  const https = h.get("x-forwarded-proto") === "https" || (h.get("origin") ?? "").startsWith("https://");
  const store = await cookies();
  store.set(LOCALE_COOKIE, locale, {
    path: "/",
    maxAge: LOCALE_COOKIE_MAX_AGE,
    sameSite: "lax",
    secure: https,
  });
}
