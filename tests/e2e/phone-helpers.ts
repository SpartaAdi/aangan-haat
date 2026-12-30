import { execFileSync } from "node:child_process";
import { expect, test, type Browser, type BrowserContext, type Page, type TestInfo } from "@playwright/test";
import { nameAndConsent, randomMobile, returning, settled, signInWithMobile } from "./helpers";
import { istDay, midnightProblem } from "./midnight";

/**
 * How to sign in a test person (S-TEST, 21 Dec 2026):
 * 1. Sign-in is only set-up for your test → `fastSignIn(browser, baseURL!, first, last, asHost)` (tests/e2e/fast-signin.ts):
 *    a fresh account + real session, no screens, local Supabase only. Same arguments and result as `signedIn`.
 * 2. Your test is ABOUT sign-in, consent, onboarding, re-accept, passkeys or admin → `signedIn` below (the real screens).
 * 3. Never reuse one person across files; never a fixed sleep (`waitForTimeout` needs an `// allowed:` reason).
 */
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
/**
 * Letters only (names reject digits); unique per run, since earlier runs leave rows behind. Consonants only (no y), so
 * it can never spell a test name: "Kathak binap" once made a search for "Bina" match every row.
 */
export const tag = () => Array.from({ length: 5 }, () => "bcdfghjklmnpqrstvwxz"[Math.floor(Math.random() * 20)]).join("");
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
  if (left <= minutes) {
    // S10d Part H: the wait used to outlast the hook's own time limit (runs started 23:40–00:00 IST timed out). Give
    // this hook / test the wait plus its usual time, then start on the new India day. Nothing is skipped or weakened.
    const waitMs = (left * 60 + 5) * 1000;
    test.setTimeout(test.info().timeout + waitMs);
    await new Promise((r) => setTimeout(r, waitMs));
  }
  setupDay.set(test.info().file, istDay()); // S-RLS Part 5: the day this file set up "today" on
}

/**
 * S-RLS Part 5 · a date-sensitive file (one that calls notNearIstMidnight in its set-up) adds
 * `test.afterEach(crossedMidnightCheck)`. When a test fails after India's date changed since set-up, it gets a second,
 * plain error: "crossed midnight in India: re-run". The test still fails (never a skip); this only says why.
 */
const setupDay = new Map<string, string>();
export async function crossedMidnightCheck({}, info: TestInfo) {
  if (info.status === info.expectedStatus) return;
  const problem = midnightProblem(setupDay.get(info.file) ?? null);
  if (problem) throw new Error(problem);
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
  await settled(page);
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
 * 1. no sideways scroll · 2. no clipped text · 3. no word split across lines · 4. no amount (₹…) split across lines.
 * Same approach as scripts/ui-audit.mjs, plus 2–4. Graded by decisions already on record (docs/STATE.md, S7b):
 *  - errors: sideways scroll, text clipped with no way to read it, an amount split, a word split at a real phone width;
 *  - notes:  a word split at 320 px ("At 320 px + Hindi + Bigger text a long word can break; real phones are ≥ 360 px"),
 *            and one-line text cut with "…" that keeps its full text in title (the Fees row's parent · batch line).
 * A time or date range may wrap at its dash ("6:30–" / "7:45"): that is a normal line break, not a split word.
 * Links shown as text ("break-all", on purpose) are skipped.
 */
export async function layoutProblems(page: Page, o: { narrow: boolean } = { narrow: false }): Promise<{ errors: string[]; notes: string[] }> {
  await settled(page);
  return page.evaluate((narrow) => {
    const errors: string[] = [];
    const notes: string[] = [];
    const vw = window.innerWidth;
    if (document.documentElement.scrollWidth > vw + 1) errors.push(`sideways scroll: page is ${document.documentElement.scrollWidth}px wide at ${vw}px`);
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
      if (!clips || el.scrollWidth <= el.clientWidth + 1) continue;
      const msg = `clipped: ${name(el)} needs ${el.scrollWidth}px, has ${el.clientWidth}px`;
      if (s.textOverflow === "ellipsis" && el.getAttribute("title") === (el.textContent ?? "").trim()) notes.push(`${msg} (one line on purpose, full text kept)`);
      else errors.push(msg);
    }
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const parent = n.parentElement;
      if (!parent || ["SCRIPT", "STYLE", "OPTION", "TEXTAREA"].includes(parent.tagName) || !visible(parent)) continue;
      if (parent.closest("[data-sonner-toaster]") || getComputedStyle(parent).wordBreak === "break-all") continue;
      const text = n.textContent ?? "";
      const lineHeight = parseFloat(getComputedStyle(parent).lineHeight) || parseFloat(getComputedStyle(parent).fontSize) * 1.4;
      // Pieces: words, split after a dash (en dash, hyphen) so a range may wrap there.
      for (const m of text.matchAll(/[^\s–-]+[–-]?|[–-]/g)) {
        if (/:\/\/|^\/|^www\./.test(m[0]) || m[0].length < 2) continue;
        const range = document.createRange();
        range.setStart(n, m.index!);
        range.setEnd(n, m.index! + m[0].length);
        const rects = [...range.getClientRects()].filter((r) => r.width > 0);
        if (rects.length < 2 || !rects.some((r) => Math.abs(r.top - rects[0]!.top) > lineHeight / 2)) continue;
        if (/₹/.test(m[0])) errors.push(`amount split across lines: "${m[0]}" in ${name(parent)}`);
        else (narrow ? notes : errors).push(`word split across lines: "${m[0]}" in ${name(parent)}`);
      }
    }
    return { errors: [...new Set(errors)].slice(0, 20), notes: [...new Set(notes)].slice(0, 20) };
  }, o.narrow);
}

/**
 * A screenshot for a human glance. 1 px per CSS px, because WebKit refuses images taller than 32,767 px and the
 * Hindi + Bigger text legal pages at 320 px are longer than that at the iPhone's 3x. A page still too tall gets
 * a screen-sized shot only.
 */
export async function glance(page: Page): Promise<Buffer> {
  const tall = await page.evaluate(() => document.documentElement.scrollHeight);
  // R5a: for a full-page picture Chromium makes the screen 4 × 4 px for a blink. An open sheet with a box in use measures
  // itself again then (vaul, for the keyboard) and stayed 1 px high. So with a sheet open: only what stands on the screen.
  const sheet = await page.locator("[data-vaul-drawer]").count();
  return page.screenshot({ fullPage: tall < 30000 && !sheet, scale: "css" });
}

/** Runs the four checks, attaches a full-page screenshot (and any notes) to the report; fails on errors only. */
export async function expectFits(page: Page, info: TestInfo, label: string) {
  const narrow = page.viewportSize()!.width <= 320;
  const { errors, notes } = await layoutProblems(page, { narrow });
  await info.attach(`${label}.png`, { body: await glance(page), contentType: "image/png" });
  if (notes.length) await info.attach(`${label} notes.txt`, { body: notes.join("\n"), contentType: "text/plain" });
  expect(errors, `${label}: ${page.url()}`).toEqual([]);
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
      (async () => {
        const body = await Promise.race([
          r.text().catch(() => null),
          new Promise<"open">((done) => setTimeout(() => done("open"), 10_000)),
        ]);
        if (body !== "open") {
          if (body !== null) bodies.push({ url: r.url(), body });
          return;
        }
        // The browser never finished (or cancelled) this body, e.g. a link's background pre-load cut off by
        // the next screen. Ask the server for the same address with the same headers and cookies, and check
        // that copy instead, so nothing the server sends goes unread. The address is printed for the log.
        console.log(`[open request after 10 s, checked by a second fetch] ${r.request().method()} ${r.url()}`);
        if (r.request().method() !== "GET") throw new Error(`a ${r.request().method()} body never finished: ${r.url()}`);
        const headers = await r.request().allHeaders();
        const again = await page.context().request.fetch(r.url(), { method: r.request().method(), headers, maxRedirects: 0 });
        bodies.push({ url: r.url(), body: await again.text() });
      })(),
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
