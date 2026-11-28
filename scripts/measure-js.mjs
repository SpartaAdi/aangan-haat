// Honest JS weight per route: every same-origin script fetched until idle, gzip -9.
// Usage: pnpm build && pnpm start -p 3200, then: node scripts/measure-js.mjs http://localhost:3200 /signin /signin/phone
// LIST=1 lists each chunk; SEND=1 also taps "Send code by SMS" on the phone screen.
import { chromium, devices } from "@playwright/test";
import { gzipSync } from "node:zlib";
const base = process.argv[2]; const paths = process.argv.slice(3);
const browser = await chromium.launch();
for (const p of paths) {
  const ctx = await browser.newContext({ ...devices["Pixel 5"] });
  await ctx.addCookies([{ name: "NEXT_LOCALE", value: "en", url: base }, { name: "aangan_onboarded", value: "1", url: base }]);
  const page = await ctx.newPage();
  const sizes = new Map();
  page.on("console", (m) => console.log("   CONSOLE", m.type(), m.text().slice(0, 200)));
  page.on("pageerror", (e) => console.log("   PAGEERROR", e.message.slice(0, 200)));
  page.on("requestfailed", (r) => console.log("   FAILED", r.url().slice(0, 120), r.failure()?.errorText));
  page.on("response", async (r) => {
    if (r.request().resourceType() !== "script" || !r.url().startsWith(base)) return;
    try { sizes.set(r.url(), gzipSync(await r.body(), { level: 9 }).length); } catch {}
  });
  await page.goto(base + p, { waitUntil: "networkidle" });
  await page.waitForTimeout(1500);
  if (process.env.SEND && p.includes("phone")) {
    const before = [...sizes.values()].reduce((a, b) => a + b, 0);
    console.log("   before tapping Send:", (before / 1024).toFixed(1));
    await page.getByLabel("Mobile number").fill("9876543210");
    await page.getByRole("button", { name: "Send code by SMS" }).click();
    await page.waitForTimeout(6000);
    console.log("   screen says:", (await page.locator("main").innerText()).split("\n").slice(0, 6).join(" | "));
  }
  const total = [...sizes.values()].reduce((a, b) => a + b, 0);
  if (process.env.LIST) for (const [u, s] of sizes) console.log("   ", (s/1024).toFixed(1), u.replace(base, ""));
  const fb = 0;
  console.log(p.padEnd(16), "all JS until idle:", (total / 1024).toFixed(1), "KB gz", fb ? `(of which Firebase-related ${(fb/1024).toFixed(1)} KB)` : "");
  await ctx.close();
}
await browser.close();
