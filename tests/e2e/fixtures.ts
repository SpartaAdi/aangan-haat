/**
 * S-INFRA · every spec imports `test` from here (everything else is re-exported from @playwright/test).
 *
 * Open-request printout: every browser context a test opens (the built-in `context`/`page` and any made with
 * `browser.newContext()`) is watched. When a test times out, the requests still in flight (method + URL + how long)
 * are printed to the log and attached to the report, so a page that never finishes loading names what it waits for.
 *
 * F3 · A27 · Missing words: each screen now hands the phone only the words its parts name (src/i18n/words.tsx). A
 * forgotten one shows as a raw key ("discover.title") and the browser logs "MISSING_MESSAGE". Every watched context
 * listens for that, in either language, on any screen, also in parts that load on a tap, on error screens and offline:
 * the test during which it happened fails and names the sentence and the address.
 */
import path from "node:path";
import { test as base, type BrowserContext, type Request } from "@playwright/test";
import { photosWait } from "./helpers";

export * from "@playwright/test";

type Open = Map<Request, number>;
const watched = new WeakMap<BrowserContext, Open>();
/** Contexts opened by the test now running in this worker (one test at a time per worker). */
let current: BrowserContext[] = [];
/**
 * Every context made with `browser.newContext()` (signedIn, sameUser…) and the spec file that made it. Specs keep
 * signed-in people open across their own tests, but nothing closed them afterwards: a worker reached 36 open pages and
 * WebKit on CI stopped painting Profile in time (S9c-4, 15 Dec). They are now closed when the worker moves to another file.
 */
const ownedBy = new Map<BrowserContext, string>();
let currentFile = "";

/** Sentences a screen used without having been given them, since the last test ended (this worker). */
const missingWords: string[] = [];

function watch(ctx: BrowserContext) {
  if (watched.has(ctx)) return;
  const open: Open = new Map();
  watched.set(ctx, open);
  current.push(ctx);
  ctx.on("console", (m) => {
    if (m.type() !== "error") return;
    const text = m.text();
    if (!text.includes("MISSING_MESSAGE")) return;
    let where = "";
    try { where = m.page()?.url() ?? ""; } catch { /* the page is gone */ }
    missingWords.push(`${text.split("\n")[0]} · on ${where}`);
  });
  ctx.on("request", (r) => open.set(r, Date.now()));
  ctx.on("requestfinished", (r) => open.delete(r));
  ctx.on("requestfailed", (r) => open.delete(r));
}

/** Requests still open in the given contexts, oldest first. */
export function openRequests(contexts: BrowserContext[] = current): string[] {
  const now = Date.now();
  const rows: [number, string][] = [];
  for (const ctx of contexts) {
    for (const [r, t] of watched.get(ctx) ?? []) rows.push([t, `${r.method()} ${r.url()} (${now - t} ms, ${r.resourceType()})`]);
  }
  return rows.sort((a, b) => a[0] - b[0]).map(([, s]) => s);
}

/**
 * R5b · These files send photos and expect them to wait for Aditya. host-page.spec.ts turns that switch for the whole app
 * for some seconds; J8 (@critical) met it on 31 Dec 2026 and found its photos live. So neither runs during the other.
 * A new file that sends photos through the app belongs in this list.
 */
const SENDS_PHOTOS = ["journey-admin", "journey-class-host", "journey-kitchen", "journey-privacy", "journey-work", "r4a-live", "r4a-setup", "r5-gaps"];

export const test = base.extend<{ _openRequests: void; _photosWait: void }, { _watchContexts: void }>({
  _watchContexts: [
    async ({ browser }, use) => {
      const newContext = browser.newContext.bind(browser);
      browser.newContext = async (...args: Parameters<typeof browser.newContext>) => {
        const ctx = await newContext(...args);
        watch(ctx);
        // The file making it (also from a beforeAll hook, which runs before this file's first test).
        let file = currentFile;
        try { file = base.info().file; } catch { /* outside a test or hook */ }
        ownedBy.set(ctx, file);
        ctx.on("close", () => ownedBy.delete(ctx));
        return ctx;
      };
      await use();
    },
    { scope: "worker", auto: true },
  ],
  _openRequests: [
    async ({ context }, use, testInfo) => {
      if (testInfo.file !== currentFile) {
        const stale = [...ownedBy].filter(([, file]) => file !== testInfo.file).map(([ctx]) => ctx);
        await Promise.all(stale.map((ctx) => ctx.close().catch(() => undefined)));
        currentFile = testInfo.file;
      }
      // The built-in context was already watched when it was made, just before this line: name it here, or the printout
      // below says "none" for every test that uses the built-in `page` (it did until 27 Dec 2026).
      watch(context);
      current = [context];
      await use();
      if (testInfo.status === "timedOut" || /Timeout \d+ms exceeded|timed out/i.test(testInfo.error?.message ?? "")) {
        const rows = openRequests();
        const text = rows.length ? rows.join("\n") : "(none: every request had finished)";
        console.log(`\n[open requests at timeout] ${testInfo.titlePath.join(" › ")}\n${text}\n`);
        await testInfo.attach("open-requests-at-timeout.txt", { body: text, contentType: "text/plain" });
      }
      current = [];
      // F3: a sentence that wasn't sent with its screen. Also from a person signed in before this test (beforeAll).
      if (missingWords.length) {
        const found = [...new Set(missingWords.splice(0))];
        throw new Error(
          `A screen used ${found.length} sentence(s) it wasn't given, so a raw key stood on the screen:\n  ${found.join("\n  ")}\n` +
            "Run `node scripts/words/scan.mjs --write` and build again. If the list doesn't change, the part reads its words in a way the script can't see (scripts/words/scan.mjs).",
        );
      }
    },
    { auto: true },
  ],
  _photosWait: [
    async ({}, use, testInfo) => {
      const done = SENDS_PHOTOS.includes(path.basename(testInfo.file, ".spec.ts")) ? await photosWait() : undefined;
      await use();
      done?.();
    },
    { auto: true, timeout: 420_000 }, // its own limit: waiting for the switch doesn't use up the test's time
  ],
});
