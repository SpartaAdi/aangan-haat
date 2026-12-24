import { execFile } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { standIn } from "../../scripts/backup-store-standin.mjs";

/**
 * S-AUDIT 2a · Where the encrypted backup goes (scripts/backup-store.mjs), against a stand-in for GitHub.
 * No token: as before, with a warning. A token that works: only the private repository. A token that doesn't: red.
 */
const NOW = "2026-12-24T21:05:00Z";
const NAME = "db-backup-20261224T2100Z-abc1234";
let gh: ReturnType<typeof standIn>;
let base = "";
let dir = "";

const run = (args: string[], env: Record<string, string> = {}) =>
  new Promise<{ code: number; out: string; summary: string; output: string }>((done) => {
    const summary = join(dir, "summary.md");
    const output = join(dir, "output.txt");
    writeFileSync(summary, "");
    writeFileSync(output, "");
    execFile(
      process.execPath,
      ["scripts/backup-store.mjs", ...args],
      {
        env: {
          PATH: process.env.PATH, BACKUP_API_URL: base, BACKUP_REPO: "me/aangan-backups", BACKUP_REPO_TOKEN: "good", BACKUP_RETRY_MS: "1", BACKUP_NOW: NOW,
          GITHUB_TOKEN: "job", GITHUB_REPOSITORY: "me/app", GITHUB_STEP_SUMMARY: summary, GITHUB_OUTPUT: output, ...env,
        } as unknown as NodeJS.ProcessEnv,
      },
      (e, stdout, stderr) => done({ code: e ? Number(e.code) : 0, out: stdout + stderr, summary: readFileSync(summary, "utf8"), output: readFileSync(output, "utf8") }),
    );
  });

beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), "store-"));
  gh = standIn();
  base = await gh.start();
});
afterEach(async () => {
  await gh.stop();
  rmSync(dir, { recursive: true, force: true });
});

describe("place · where this backup goes", () => {
  it("no token yet: the public repository as before, with a loud warning, and nothing is asked of GitHub", async () => {
    const r = await run(["place"], { BACKUP_REPO_TOKEN: "" });
    expect(r).toMatchObject({ code: 0, output: "place=public\n" });
    expect(r.out).toContain("::warning");
    expect(r.summary).toContain("still in the public repository");
    expect(r.summary).toContain("docs/RUNBOOK.md");
    expect(gh.state.log).toEqual([]);
  });
  it("a token that works: the private repository, and the day the token stops", async () => {
    gh.state.expires = "2027-12-20 05:00:00 UTC";
    const r = await run(["place"]);
    expect(r).toMatchObject({ code: 0, output: "place=private\n" });
    expect(r.summary).toContain("2027-12-20");
    expect(r.out).not.toContain("::warning");
  });
  it("a token that stops within 3 weeks: still works, with a warning", async () => {
    gh.state.expires = "2027-01-05 05:00:00 UTC";
    const r = await run(["place"]);
    expect(r.code).toBe(0);
    expect(r.out).toContain("::warning");
    expect(r.out).toContain("11 days");
  });
  it("refused, expired, or for another repository: red, and never back to the public place", async () => {
    const cases: Record<string, string>[] = [{ BACKUP_REPO_TOKEN: "old" }, { BACKUP_REPO: "me/other" }];
    for (const env of cases) {
      const r = await run(["place"], env);
      expect(r.code).toBe(1);
      expect(r.out).toContain("::error");
      expect(r.output).toBe("");
      expect(r.out).not.toContain(env.BACKUP_REPO_TOKEN ?? "good");
    }
  });
  it("a backup repository that isn't private: red, nothing is sent", async () => {
    gh.state.isPrivate = false;
    expect(await run(["place"])).toMatchObject({ code: 1, output: "" });
    const file = join(dir, `${NAME}.tar.gz.gpg`);
    writeFileSync(file, "x");
    expect((await run(["upload", file])).code).toBe(1);
    expect(gh.state.releases).toHaveLength(0);
  });
});

describe("upload, download, proven, prune", () => {
  it("the file that comes back is the file that went up; it counts as proven only after its restore", async () => {
    const file = join(dir, `${NAME}.tar.gz.gpg`);
    const bytes = Buffer.from(Array.from({ length: 5000 }, (_, i) => i % 256));
    writeFileSync(file, bytes);
    expect((await run(["upload", file])).code).toBe(0);
    expect(gh.state.releases[0]).toMatchObject({ tag_name: NAME, prerelease: true });
    expect((await run(["proven"])).code).toBe(1);
    const back = join(dir, "back.gpg");
    expect((await run(["download", NAME, back])).code).toBe(0);
    expect(readFileSync(back).equals(bytes)).toBe(true);
    expect((await run(["mark-proven", NAME])).code).toBe(0);
    expect(gh.state.releases[0]).toMatchObject({ prerelease: false });
    expect((await run(["proven"])).code).toBe(0);
  });
  it("a short hiccup at GitHub is tried again, without a second copy", async () => {
    const file = join(dir, `${NAME}.tar.gz.gpg`);
    writeFileSync(file, "abc");
    gh.state.failNext = 2;
    expect((await run(["upload", file])).code).toBe(0);
    expect((await run(["upload", file])).code).toBe(0);
    expect(gh.state.releases).toHaveLength(1);
    expect(gh.state.releases[0]!.assets).toHaveLength(1);
  });
  it("files older than 30 days go, with their tags; newer ones and anything that isn't a backup stay", async () => {
    for (const t of ["db-backup-20261224T2100Z-abc1234", "db-backup-20261125T2100Z-1111111", "db-backup-20261123T2100Z-2222222", "db-backup-20260101T2100Z-3333333", "notes-v1"]) gh.seed(t);
    expect((await run(["prune", "30"])).code).toBe(0);
    expect([...gh.state.tags].sort()).toEqual(["db-backup-20261125T2100Z-1111111", "db-backup-20261224T2100Z-abc1234", "notes-v1"]);
    expect(gh.state.releases).toHaveLength(3);
  });
  it("more than one page of old files", async () => {
    for (let i = 0; i < 130; i++) gh.seed(`db-backup-20260${1 + (i % 9)}${String(1 + (i % 28)).padStart(2, "0")}T${String(i % 24).padStart(2, "0")}${String(i % 60).padStart(2, "0")}Z-${String(i).padStart(7, "0")}`);
    gh.seed(NAME);
    expect((await run(["prune", "30"])).code).toBe(0);
    expect(gh.state.releases).toHaveLength(1);
  });
});

describe("delete-public · the button for the old files", () => {
  const fill = () => {
    gh.state.artifacts = [
      ...Array.from({ length: 152 }, (_, i) => ({ id: 1000 + i, name: `db-backup-20261201T2100Z-${i}` })),
      { id: 1, name: "playwright-report-full-3" },
    ];
  };
  it("refuses until a backup in the private place has been restored in the last 2 days", async () => {
    fill();
    gh.seed("db-backup-20261224T2100Z-abc1234", { prerelease: true });
    gh.seed("db-backup-20261220T2100Z-abc1234");
    const r = await run(["delete-public"]);
    expect(r.code).toBe(1);
    expect(gh.state.artifacts).toHaveLength(153);
  });
  it("then deletes every backup file there and nothing else", async () => {
    fill();
    gh.seed(NAME);
    const r = await run(["delete-public"]);
    expect(r.code).toBe(0);
    expect(gh.state.artifacts.map((a) => a.name)).toEqual(["playwright-report-full-3"]);
    expect(r.summary).toContain("152");
  });
  it("without the private place's token it does nothing", async () => {
    fill();
    expect((await run(["delete-public"], { BACKUP_REPO_TOKEN: "" })).code).toBe(1);
    expect(gh.state.artifacts).toHaveLength(153);
  });
});
