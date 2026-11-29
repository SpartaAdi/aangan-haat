// Waits until a URL answers (used to start the second e2e server after the first one has built).
// Usage: node scripts/wait-url.mjs http://localhost:3100 && pnpm start -p 3101
const url = process.argv[2];
const until = Date.now() + 10 * 60_000;
for (;;) {
  try {
    const res = await fetch(url, { redirect: "manual" });
    if (res.status > 0) break;
  } catch {
    // not up yet
  }
  if (Date.now() > until) process.exit(1);
  await new Promise((r) => setTimeout(r, 1000));
}
