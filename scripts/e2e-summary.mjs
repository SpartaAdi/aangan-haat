// CI job summary for the Playwright run, in plain words: which phone steps failed ("F7 failed").
// Reads Playwright's JSON report (built-in reporter, see playwright.config.ts) and appends Markdown to
// $GITHUB_STEP_SUMMARY (or prints it). Step IDs come from the test titles: "F7 F8 · host confirms UPI …" → F7, F8
// (docs/PHONE-TESTS-MAP.md). Tests without step IDs are listed by file and title.
// Usage: node scripts/e2e-summary.mjs <results.json> [shard label]
import { appendFileSync, existsSync, readFileSync } from "node:fs";

const [file, shard = ""] = process.argv.slice(2);
const out = (s) => (process.env.GITHUB_STEP_SUMMARY ? appendFileSync(process.env.GITHUB_STEP_SUMMARY, s + "\n") : console.log(s));
if (!file || !existsSync(file)) {
  out(`### Phone tests ${shard}\nNo Playwright report was written (the run stopped before the tests, see the log).`);
  process.exit(0);
}
const report = JSON.parse(readFileSync(file, "utf8"));
const STEP = /^((?:(?:[CTFURXLD]\d{1,2}|S\d{1,2}-\d{1,2})\s+)+)·/; // S8 on: segment-numbered steps ("S8-3")
const failed = new Map(); // key → { steps, where, projects }
const flaky = new Map();
let passed = 0;
let skipped = 0;
const walk = (suite, path) => {
  for (const s of suite.suites ?? []) walk(s, s.file ?? path);
  for (const spec of suite.specs ?? []) {
    for (const t of spec.tests ?? []) {
      const key = `${spec.file ?? path} › ${spec.title}`;
      const steps = spec.title.match(STEP)?.[1].trim().split(/\s+/) ?? [];
      const into = t.status === "unexpected" ? failed : t.status === "flaky" ? flaky : null;
      if (t.status === "expected") passed++;
      if (t.status === "skipped") skipped++;
      if (!into) continue;
      const row = into.get(key) ?? { steps, where: key, projects: [] };
      row.projects.push(t.projectName);
      into.set(key, row);
    }
  }
};
for (const s of report.suites ?? []) walk(s, s.file);

const lines = [`### Phone tests ${shard}`.trim()];
const ids = (m) => [...new Set([...m.values()].flatMap((r) => r.steps))].sort();
if (!failed.size) lines.push(`✅ All passed (${passed} passed${skipped ? `, ${skipped} skipped` : ""}).`);
else {
  const f = ids(failed);
  lines.push(`❌ **${f.length ? f.join(", ") + " failed" : "Tests failed"}** (${failed.size} test${failed.size > 1 ? "s" : ""}; ${passed} passed).`, "", "| Steps | Test | Phone |", "|---|---|---|");
  for (const r of failed.values()) lines.push(`| ${r.steps.join(" ") || "—"} | ${r.where.replace(/\|/g, "/")} | ${r.projects.join(", ")} |`);
}
if (flaky.size) {
  const f = ids(flaky);
  lines.push("", `⚠️ Passed only on the second try (flaky, to be fixed): ${f.length ? f.join(", ") : ""}`, "");
  for (const r of flaky.values()) lines.push(`- ${r.where} (${r.projects.join(", ")})`);
}
out(lines.join("\n") + "\n");
