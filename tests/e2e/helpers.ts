import { readFileSync } from "node:fs";
import type { BrowserContext, Page } from "@playwright/test";

/** Settings from .env.local (local Supabase). Sign-in tests are skipped when it isn't configured. */
export function localEnv(): Record<string, string> {
  try {
    return Object.fromEntries(
      readFileSync(".env.local", "utf8")
        .split("\n")
        .filter((l) => /^[A-Z_]+=/.test(l))
        .map((l) => {
          const i = l.indexOf("=");
          return [l.slice(0, i), l.slice(i + 1).replace(/^"|"$/g, "")];
        }),
    );
  } catch {
    return {};
  }
}
const env = localEnv();
export const hasLocalSupabase = /127\.0\.0\.1|localhost/.test(env.SUPABASE_URL ?? "");
export const MAILPIT = process.env.MAILPIT_URL ?? "http://127.0.0.1:54324";

/** A returning visitor: language chosen, welcome seen. */
export async function returning(context: BrowserContext, baseURL: string, locale: "en" | "hi" = "en") {
  await context.addCookies([
    { name: "NEXT_LOCALE", value: locale, url: baseURL },
    { name: "aangan_onboarded", value: "1", url: baseURL },
  ]);
}

/** A fresh Indian mobile each run (fake Firebase in the browser, code 123456 → real Send SMS Hook → Supabase). */
export function randomMobile(): string {
  return `98${String(Math.floor(Math.random() * 1e8)).padStart(8, "0")}`;
}
export const FAKE_SMS_CODE = "123456";

export async function emailCode(address: string): Promise<string> {
  for (let i = 0; i < 20; i++) {
    const res = await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:${address}`)}`);
    const list = (await res.json()) as { messages?: Array<{ Subject: string }> };
    const code = list.messages?.[0]?.Subject.match(/\d{6}/)?.[0];
    if (code) return code;
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error("no email code arrived");
}

export async function signInWithMobile(page: Page, mobile: string) {
  await page.getByLabel("Mobile number").fill(mobile);
  await page.getByRole("button", { name: "Send code by SMS" }).click();
  await page.getByText("We sent a code to").waitFor();
  await page.getByLabel("Enter the 6-digit code").fill(FAKE_SMS_CODE);
}

export async function nameAndConsent(page: Page, first = "Asha", last = "K") {
  await page.waitForURL("**/signin/name");
  await page.getByLabel("First name").fill(first);
  await page.getByLabel("Last name").fill(last);
  await page.getByRole("button", { name: "Continue" }).click();
  await page.waitForURL("**/signin/consent");
  await page.getByLabel("I am 18 or older").check({ force: true });
  await page.getByLabel("I accept the Terms of Use and Privacy Notice").check({ force: true });
  await page.getByRole("button", { name: "Agree and continue" }).click();
}

/** Waits for the page to settle (e.g. after a language switch re-renders it), then checks for sideways scroll. */
export async function noHorizontalOverflow(page: Page): Promise<boolean> {
  await page.waitForLoadState("networkidle");
  return page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
}
