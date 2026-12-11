import { execFileSync } from "node:child_process";
import { expect, type Browser, type BrowserContext, type Page, type TestInfo } from "@playwright/test";
import { nameAndConsent, randomMobile, returning, signInWithMobile } from "./helpers";

/**
 * Shared pieces for the phone-*.spec.ts files (TEST segment, 11 Dec 2026): each test title starts with the
 * docs/PHONE-TESTS.md step IDs it covers, and docs/PHONE-TESTS-MAP.md maps every step to its test.
 * Set-up goes straight into the LOCAL database, like the other specs.
 */
const DB = process.env.LOCAL_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
export function sql(query: string): string {
  return execFileSync("psql", [DB, "-X", "-q", "-t", "-A", "-v", "ON_ERROR_STOP=1", "-c", query], { encoding: "utf8" }).trim();
}
export const q = (s: string) => `'${s.replace(/'/g, "''")}'`;
export const digits = (v: string) => v.replace(/\D/g, "");
export const uuid = (v: string) => {
  if (!/^[0-9a-f-]{36}$/.test(v)) throw new Error(`bad uuid: ${v}`);
  return v;
};
/** Letters only (names reject digits); unique per run, since earlier runs leave rows behind. */
export const tag = () => Array.from({ length: 5 }, () => "abcdefghijklmnopqrstuvwxyz"[Math.floor(Math.random() * 26)]).join("");
const iso = (d: Date) => d.toISOString().slice(0, 10);
/** "Today" as the server sees it (IST). */
export const istToday = () => iso(new Date(Date.now() + 330 * 60_000));
export const addDays = (date: string, n: number) => {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return iso(d);
};

/**
 * The server decides "today" (IST), so page.clock can't move it. A test that sets up "today" and checks it a few
 * seconds later must not straddle midnight IST (STATE: a test that ran across 23:59 once broke). Waits it out.
 */
export async function notNearIstMidnight(minutes = 5) {
  const ist = new Date(Date.now() + 330 * 60_000);
  const left = 24 * 60 - (ist.getUTCHours() * 60 + ist.getUTCMinutes());
  if (left <= minutes) await new Promise((r) => setTimeout(r, (left * 60 + 5) * 1000));
}

export type Person = { context: BrowserContext; page: Page; mobile: string; id: string };

/** One SMS sign-in per role per file (the local Supabase allows 200 codes an hour); reuse the session after. */
export async function signedIn(browser: Browser, baseURL: string, first: string, last: string, asHost = false): Promise<Person> {
  const context = await browser.newContext();
  await returning(context, baseURL);
  const page = await context.newPage();
  const mobile = randomMobile();
  await page.goto(asHost ? "/signin/phone?as=host" : "/signin/phone");
  await signInWithMobile(page, mobile);
  await nameAndConsent(page, first, last);
  await page.waitForURL((u) => !u.pathname.startsWith("/signin"));
  await page.waitForLoadState("networkidle");
  const id = uuid(sql(`select id from public.profile where phone = '91${digits(mobile)}'`));
  return { context, page, mobile, id };
}

/** A second context with the same sign-in, at a given width, language and text size. */
export async function sameUser(browser: Browser, baseURL: string, who: Person, o: { width: number; height?: number; locale: "en" | "hi"; large: boolean }) {
  const context = await browser.newContext({ viewport: { width: o.width, height: o.height ?? 740 } });
  await context.addCookies([...(await who.context.cookies()), { name: "aangan_text", value: o.large ? "large" : "normal", url: baseURL }]);
  await returning(context, baseURL, o.locale);
  return { context, page: await context.newPage() };
}

/**
 * The four "nothing cut off" checks from the phone steps (C13, T12, F15, U1, L2, R7, X7), on the page as shown:
 * 1. no sideways scroll · 2. no clipped text (overflow hidden/clip and wider content) · 3. no word broken across
 * lines · 4. no amount (₹…) broken across lines. Same approach as scripts/ui-audit.mjs, plus 2–4.
 * Links shown as text (they break on purpose: "break-all") are skipped.
 */
export async function layoutProblems(page: Page): Promise<string[]> {
  await page.waitForLoadState("networkidle");
  return page.evaluate(() => {
    const out: string[] = [];
    const vw = window.innerWidth;
    if (document.documentElement.scrollWidth > vw + 1) out.push(`sideways scroll: page is ${document.documentElement.scrollWidth}px wide at ${vw}px`);
    const visible = (el: Element) => {
      const r = el.getBoundingClientRect();
      const s = getComputedStyle(el);
      return r.width > 2 && r.height > 2 && s.visibility !== "hidden" && s.display !== "none" && Number(s.opacity) > 0;
    };
    const name = (el: Element) => (el.getAttribute("data-testid") ?? el.tagName.toLowerCase()) + ` "${(el.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 40)}"`;
    for (const el of document.querySelectorAll("body *")) {
      if (["SCRIPT", "STYLE", "svg", "path", "INPUT", "TEXTAREA", "SELECT", "OPTION"].includes(el.tagName) || !visible(el)) continue;
      if (!(el.textContent ?? "").trim()) continue;
      const s = getComputedStyle(el);
      const clips = ["hidden", "clip"].includes(s.overflowX) || s.textOverflow === "ellipsis";
      if (clips && el.scrollWidth > el.clientWidth + 1) out.push(`clipped: ${name(el)} needs ${el.scrollWidth}px, has ${el.clientWidth}px`);
    }
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const parent = n.parentElement;
      if (!parent || ["SCRIPT", "STYLE", "OPTION", "TEXTAREA"].includes(parent.tagName) || !visible(parent)) continue;
      if (parent.closest("[data-sonner-toaster]") || getComputedStyle(parent).wordBreak === "break-all") continue;
      const text = n.textContent ?? "";
      const lineHeight = parseFloat(getComputedStyle(parent).lineHeight) || parseFloat(getComputedStyle(parent).fontSize) * 1.4;
      for (const m of text.matchAll(/\S+/g)) {
        if (/:\/\/|^\/|^www\./.test(m[0])) continue;
        const range = document.createRange();
        range.setStart(n, m.index!);
        range.setEnd(n, m.index! + m[0].length);
        const rects = [...range.getClientRects()].filter((r) => r.width > 0);
        if (rects.length < 2) continue;
        if (rects.some((r) => Math.abs(r.top - rects[0]!.top) > lineHeight / 2)) {
          out.push(`${/₹/.test(m[0]) ? "amount" : "word"} broken across lines: "${m[0]}" in ${name(parent)}`);
        }
      }
    }
    return [...new Set(out)].slice(0, 20);
  });
}

/** Runs the four checks and attaches a full-page screenshot to the report for a human glance. */
export async function expectFits(page: Page, info: TestInfo, label: string) {
  const problems = await layoutProblems(page);
  await info.attach(`${label}.png`, { body: await page.screenshot({ fullPage: true }), contentType: "image/png" });
  expect(problems, `${label}: ${page.url()}`).toEqual([]);
}

/**
 * Privacy guard for public pages: records every document / fetch response a guest receives, so a test can assert
 * that no phone number, flat number or child name reached the phone, even in data the screen doesn't show.
 */
export function recordResponses(page: Page) {
  const bodies: { url: string; body: string }[] = [];
  const pending: Promise<void>[] = [];
  page.on("response", (r) => {
    const type = r.request().resourceType();
    if (!["document", "fetch", "xhr"].includes(type)) return;
    pending.push(
      r
        .text()
        .then((body) => void bodies.push({ url: r.url(), body }))
        .catch(() => undefined),
    );
  });
  return async () => {
    await Promise.all(pending);
    return bodies;
  };
}

export async function expectNothingPrivate(read: () => Promise<{ url: string; body: string }[]>, secrets: string[]) {
  const bodies = await read();
  expect(bodies.length).toBeGreaterThan(0);
  for (const { url, body } of bodies) {
    for (const s of secrets) expect(body.includes(s), `"${s}" was sent to a guest in ${url}`).toBe(false);
    // Any flat number at all (B2-102 style), not only the ones we seeded.
    expect(body.match(/\b[AB]\d{1,2}-\d{2,4}\b/)?.[0] ?? null, `a flat number was sent to a guest in ${url}`).toBeNull();
  }
}
