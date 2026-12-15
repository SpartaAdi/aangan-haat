import { defineConfig, devices } from "@playwright/test";

const PORT = Number(process.env.PORT ?? 3100);
/** Same build, PASSKEYS=off (tests/e2e/passkeys.spec.ts). */
const OFF_PORT = PORT + 1;

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  // No second tries, in CI too (Aditya, 11 Dec 2026): a test that only passes on a retry is fixed or removed, never
  // retried into green. To debug a failure, run it again with --trace on.
  retries: 0,
  // CI: the JSON report feeds the job summary that names failed phone steps (scripts/e2e-summary.mjs).
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }], ["json", { outputFile: "e2e-results/results.json" }]] : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "off",
    // S-INFRA: the offline helper (service worker) is off by default. Each fresh test session would otherwise install
    // it and pre-download ~235 files from the one test server while the test loads pages (a real phone does that once).
    // Specs that test the worker, offline or phone alerts turn it on with test.use({ serviceWorkers: "allow" }).
    serviceWorkers: "block",
  },
  projects: [
    // S-INFRA (Aditya, 15 Dec 2026): the iPhone project runs on WebKit everywhere, locally too: the same engine as CI
    // and real iPhones. Install it with `pnpm exec playwright install webkit`.
    { name: "iPhone 13", use: { ...devices["iPhone 13"], browserName: "webkit" } },
    { name: "Pixel 5", use: { ...devices["Pixel 5"] } },
  ],
  // Production build: the service worker only exists there.
  // FIREBASE_E2E_URL = run firebase-live.spec.ts against a deployed preview instead (no local server).
  // Two servers from ONE build: :3100 with passkeys on (the passkey tests), :3101 with PASSKEYS=off
  // (proves every passkey screen is hidden). PASSKEYS is read at run time, so no second build.
  webServer: process.env.FIREBASE_E2E_URL ? undefined : [
    {
      command: process.env.E2E_SKIP_BUILD ? `pnpm start -p ${PORT}` : `pnpm build && pnpm start -p ${PORT}`,
      url: `http://localhost:${PORT}`,
      timeout: 300_000,
      reuseExistingServer: !process.env.CI,
      env: { PASSKEYS: "on" },
    },
    {
      command: `node scripts/wait-url.mjs http://localhost:${PORT} && pnpm start -p ${OFF_PORT}`,
      url: `http://localhost:${OFF_PORT}`,
      timeout: 600_000,
      reuseExistingServer: !process.env.CI,
      env: { PASSKEYS: "off" },
    },
  ],
});
