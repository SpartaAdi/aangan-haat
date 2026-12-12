// S9d · What does PostHog actually send? Intercepts every request to the PostHog host in the browser (nothing leaves
// the machine) and prints each event with its property names, so two builds (e.g. full vs slim posthog-js) can be
// compared. Not a CI gate.
// Usage: NEXT_PUBLIC_POSTHOG_KEY=phc_local_check NEXT_PUBLIC_POSTHOG_HOST=https://posthog.invalid pnpm build
//        pnpm start -p 3100 &   node scripts/perf/posthog-check.mjs http://localhost:3100 > out.txt
import { chromium, devices } from "@playwright/test";
import { gunzipSync } from "node:zlib";

const base = process.argv[2] ?? "http://localhost:3100";
const HOST = "posthog.invalid";
// PostHog drops events from automated browsers (navigator.webdriver): look like a normal phone for this check.
const browser = await chromium.launch({ args: ["--disable-blink-features=AutomationControlled"] });
const ctx = await browser.newContext({ ...devices["Pixel 5"] });
// ...and its brand list says "HeadlessChrome": hide it, as a real phone's wouldn't say that.
await ctx.addInitScript(() => Object.defineProperty(Navigator.prototype, "userAgentData", { get: () => undefined }));
await ctx.addCookies([{ name: "NEXT_LOCALE", value: "en", url: base }, { name: "aangan_onboarded", value: "1", url: base }]);
const events = [];
const urls = new Set();

function decode(req) {
  const raw = req.postDataBuffer();
  if (!raw) return [];
  let text;
  try {
    text = raw[0] === 0x1f && raw[1] === 0x8b ? gunzipSync(raw).toString("utf8") : raw.toString("utf8");
  } catch {
    text = raw.toString("utf8");
  }
  if (text.startsWith("data=")) text = Buffer.from(decodeURIComponent(text.slice(5)), "base64").toString("utf8");
  try {
    const body = JSON.parse(text);
    return Array.isArray(body) ? body : body.batch ?? [body];
  } catch {
    return [{ event: `(unparsed ${text.length} bytes)` }];
  }
}

await ctx.route(`https://${HOST}/**`, async (route) => {
  const req = route.request();
  const u = new URL(req.url());
  urls.add(`${req.method()} ${u.pathname}`);
  for (const e of decode(req)) events.push(e);
  await route.fulfill({ status: 200, contentType: "application/json", body: "{}" });
});

const page = await ctx.newPage();
for (const path of ["/", "/search?q=dance", "/saved"]) {
  await page.goto(base + path, { waitUntil: "networkidle" });
  await page.waitForTimeout(5000);
}
// Leaving the page flushes anything still queued.
await page.goto("about:blank");
await page.waitForTimeout(1000);

console.log("Requests:", [...urls].sort().join(" | ") || "none");
for (const e of events) {
  const props = Object.keys(e.properties ?? {}).sort();
  console.log(e.event, "·", props.join(","));
  const url = e.properties?.$current_url;
  if (url) console.log("   $current_url =", url);
}
console.log(`${events.length} events`);
await browser.close();
