import fs, { readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";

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
export const MAILPIT = process.env.MAILPIT_URL ?? "http://127.0.0.1:54334";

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

/**
 * S10d · "the page has settled", web-first (replaces waitForLoadState("networkidle"), which never settles on CI WebKit
 * while any request stays open): every file in the page's HTML has loaded, React has started on the page, its heading
 * or main area (when it has one) is visible, and nothing on it is still busy ([aria-busy="true"]).
 */
export async function settled(page: Page, anchor?: import("@playwright/test").Locator) {
  await page.waitForLoadState("load");
  // A JSON or text response (e.g. /api/feed-count) has no page to start: loaded is settled.
  if ((await page.evaluate(() => document.contentType)) !== "text/html") return;
  await untilLive(page.locator("body"));
  const main = anchor ?? page.locator("main, h1").first();
  if (anchor || (await page.locator("main, h1").count()) > 0) await expect(main).toBeVisible();
  await expect(page.locator('[aria-busy="true"]')).toHaveCount(0, { timeout: 15_000 });
}

/** Waits for the page to settle (e.g. after a language switch re-renders it), then checks for sideways scroll. */
export async function noHorizontalOverflow(page: Page): Promise<boolean> {
  await settled(page);
  return page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
}

/**
 * One holder at a time across Playwright workers on this machine (both phone projects share one local database).
 * For a spec that flips app-wide state, e.g. host-page.spec.ts and private.app_setting photo_review: hold it for the
 * whole file. A lock older than `staleMs` (a crashed worker) is taken over. Returns the release function.
 */
export async function holdLock(name: string, o: { waitMs?: number; staleMs?: number } = {}): Promise<() => void> {
  const dir = path.join(os.tmpdir(), `aangan-e2e-${name}.lock`);
  const until = Date.now() + (o.waitMs ?? 240_000);
  for (;;) {
    try {
      fs.mkdirSync(dir);
      return () => fs.rmSync(dir, { recursive: true, force: true });
    } catch {
      const age = Date.now() - (fs.statSync(dir, { throwIfNoEntry: false })?.mtimeMs ?? Date.now());
      if (age > (o.staleMs ?? 300_000)) fs.rmSync(dir, { recursive: true, force: true });
      else if (Date.now() > until) throw new Error(`waited too long for the ${name} lock`);
      else await new Promise((r) => setTimeout(r, 250));
    }
  }
}

/**
 * Waits until React has hydrated this element (its event handlers are attached). On WebKit a tap that lands
 * before that does nothing, and "networkidle" isn't proof of it. React marks hydrated DOM nodes with __reactProps$….
 */
export async function untilLive(el: import("@playwright/test").Locator) {
  await el.waitFor();
  for (let i = 0; i < 100; i++) {
    if (await el.evaluate((n) => Object.keys(n).some((k) => k.startsWith("__reactProps$")))) return;
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error("the screen never finished starting up (no React handlers on the element after 10 s)");
}

/**
 * S-INFRA (Aditya, 15 Dec 2026): a speed limit in ms. On a local run it fails the test as before; on CI (shared,
 * slower machines) a miss is a GitHub warning + report annotation instead of a failure. Real speed is measured on
 * Production by Vercel Speed Insights.
 */
export function speedBound(ms: number, limit: number, label: string): void {
  if (!process.env.CI) {
    expect(ms, label).toBeLessThan(limit);
    return;
  }
  if (ms < limit) return;
  const note = `${label}: ${Math.round(ms)} ms (limit ${limit} ms, CI warning only)`;
  console.log(`::warning::${note}`);
  test.info().annotations.push({ type: "speed-warning", description: note });
}
