#!/usr/bin/env node
/**
 * S-AUDIT 2a · Where the encrypted backup file is kept (docs/RUNBOOK.md "Backups").
 * A private GitHub repository holds each file as a release; .github/workflows/db-backup.yml runs the steps below.
 * Tested against a stand-in: tests/unit/backup-store.test.ts and CI's "Backup path (local database)".
 *
 *   place                 no token → "public" (an artifact here, as before) with a loud warning; a token that works →
 *                         "private"; a token that is refused, expired or for the wrong repository → red
 *   upload <file>         a release named after the file, marked "not checked yet"; never into a repository that isn't private
 *   download <name> <out> the file back from the private repository
 *   mark-proven <name>    after its restore check passed
 *   proven                exit 0 only when a file made in the last 2 days has passed its restore check
 *   prune <days>          delete files older than this, with their tags
 *   delete-public         the button for the old files: every "db-backup-…" artifact of THIS repository, only when "proven"
 *
 * Environment: BACKUP_REPO_TOKEN (fine-grained: Contents read and write on BACKUP_REPO only), BACKUP_REPO (owner/name);
 * delete-public also GITHUB_TOKEN (actions: write) and GITHUB_REPOSITORY. Tokens are never printed.
 */
import { appendFileSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { basename } from "node:path";

const API = process.env.BACKUP_API_URL || "https://api.github.com";
const REPO = process.env.BACKUP_REPO ?? "";
const TOKEN = process.env.BACKUP_REPO_TOKEN ?? "";
const WAIT = Number(process.env.BACKUP_RETRY_MS ?? 3000);
const NOW = process.env.BACKUP_NOW ? new Date(process.env.BACKUP_NOW) : new Date();
const DAY = 86_400_000;
const HELP = "docs/RUNBOOK.md → Backups";

class Red extends Error {}
const put = (file, text) => file && appendFileSync(file, text);
const summary = (text) => put(process.env.GITHUB_STEP_SUMMARY, `${text}\n`);
const warn = (text) => console.log(`::warning title=Database backup::${text}`);

/** One call; a network slip or a 5xx answer is tried 3 times. Other answers come back as they are. */
async function call(method, url, { token = TOKEN, body, headers = {} } = {}) {
  for (let n = 1; ; n++) {
    try {
      const res = await fetch(url.startsWith("http") ? url : `${API}${url}`, {
        method,
        body,
        headers: { authorization: `Bearer ${token}`, accept: "application/vnd.github+json", "x-github-api-version": "2022-11-28", "user-agent": "db-backup", ...headers },
      });
      if (res.status < 500 || n === 3) return res;
    } catch (e) {
      if (n === 3) throw new Red(`GitHub didn't answer (${e.cause?.code ?? e.name}). Run the job again.`);
    }
    await new Promise((ok) => setTimeout(ok, WAIT * n));
  }
}
async function want(res, what) {
  if (res.ok) return res.status === 204 ? null : res.json();
  if (res.status === 401) throw new Red(`GitHub refused BACKUP_REPO_TOKEN: expired, removed or mistyped (while: ${what}). No database change goes live until it is replaced. ${HELP}`);
  const { message = "" } = await res.json().catch(() => ({}));
  throw new Red(`GitHub answered ${res.status} ${message} (while: ${what}). ${HELP}`);
}

/** The private repository, or red. Never carries on with a repository that isn't private. */
async function privateRepo() {
  if (!TOKEN) throw new Red(`BACKUP_REPO_TOKEN is not set. ${HELP}`);
  const res = await call("GET", `/repos/${REPO}`);
  if (res.status === 404 || res.status === 403) throw new Red(`BACKUP_REPO_TOKEN can't open ${REPO}: the token is for another repository, or the repository doesn't exist. ${HELP}`);
  const repo = await want(res, "open the backup repository");
  if (repo.private !== true) throw new Red(`${REPO} is not private. Nothing was sent. Make it private first. ${HELP}`);
  return res.headers.get("github-authentication-token-expiration");
}

/** When a file was made, from its name: db-backup-20261224T2100Z-abc1234. Null = not a backup. */
export function madeAt(name) {
  const m = /^db-backup-(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)Z-/.exec(name ?? "");
  return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5])) : null;
}

async function pages(path, pick, token) {
  const all = [];
  for (let n = 1; ; n++) {
    const got = pick(await want(await call("GET", `${path}?per_page=100&page=${n}`, { token }), "read the list"));
    all.push(...got);
    if (got.length < 100) return all;
  }
}
const releases = () => pages(`/repos/${REPO}/releases`, (r) => r);
async function release(name) {
  const res = await call("GET", `/repos/${REPO}/releases/tags/${encodeURIComponent(name)}`);
  return res.status === 404 ? null : want(res, `find ${name}`);
}
const nameOf = (file) => basename(file).replace(/\.tar\.gz\.gpg$/, "");

async function upload(file) {
  await privateRepo();
  const name = nameOf(file);
  if (!madeAt(name)) throw new Red(`Unexpected file name: ${name}`);
  const asset = `${name}.tar.gz.gpg`;
  const size = statSync(file).size;
  let rel = await release(name);
  if (!rel) {
    const res = await call("POST", `/repos/${REPO}/releases`, {
      body: JSON.stringify({ tag_name: name, name, prerelease: true, body: "Encrypted database backup. Not checked yet." }),
    });
    if (res.status === 422) {
      rel = await release(name);
      if (!rel) throw new Red(`${REPO} is empty. Add a README file to it first. ${HELP}`);
    } else rel = await want(res, "make the release");
  }
  for (const a of rel.assets) {
    if (a.name === asset && a.size === size) return console.log(`Already in ${REPO}: ${asset}`);
    await want(await call("DELETE", `/repos/${REPO}/releases/assets/${a.id}`), "replace a half-sent file");
  }
  const to = rel.upload_url.replace(/\{.*\}$/, "");
  if (!process.env.BACKUP_API_URL && !to.startsWith("https://uploads.github.com/")) throw new Red("Unexpected upload address.");
  const done = await want(
    await call("POST", `${to}?name=${encodeURIComponent(asset)}`, { body: readFileSync(file), headers: { "content-type": "application/octet-stream" } }),
    "send the file",
  );
  if (done.size !== size) throw new Red(`The file arrived incomplete (${done.size} of ${size} bytes).`);
  console.log(`Sent to the private repository: ${asset} (${size} bytes).`);
}

async function download(name, out) {
  const rel = await release(name);
  const a = rel?.assets.find((x) => x.name === `${name}.tar.gz.gpg`);
  if (!a) throw new Red(`${name} is not in ${REPO}.`);
  const res = await call("GET", `/repos/${REPO}/releases/assets/${a.id}`, { headers: { accept: "application/octet-stream" } });
  if (!res.ok) await want(res, "fetch the file back");
  writeFileSync(out, Buffer.from(await res.arrayBuffer()));
  console.log(`Fetched back from the private repository: ${a.name}.`);
}

async function markProven(name) {
  const rel = await release(name);
  if (!rel) throw new Red(`${name} is not in ${REPO}.`);
  await want(
    await call("PATCH", `/repos/${REPO}/releases/${rel.id}`, { body: JSON.stringify({ prerelease: false, body: "Encrypted database backup. Fetched back, restored and compared: counts match." }) }),
    "mark it as checked",
  );
  summary("Kept in the private backup repository for 30 days. The copy that was restored came from there.");
}

async function proven() {
  await privateRepo();
  const ok = (await releases()).some((r) => !r.prerelease && madeAt(r.tag_name) && NOW - madeAt(r.tag_name) < 2 * DAY);
  if (!ok) throw new Red(`No backup in the private repository has passed its restore check in the last 2 days. Run "Database backup" first and wait for green. ${HELP}`);
}

async function prune(days) {
  if (!(days >= 1)) throw new Red("prune needs a number of days.");
  const old = (await releases()).filter((r) => madeAt(r.tag_name) && NOW - madeAt(r.tag_name) > days * DAY);
  for (const r of old) {
    await want(await call("DELETE", `/repos/${REPO}/releases/${r.id}`), "delete an old backup");
    const tag = await call("DELETE", `/repos/${REPO}/git/refs/tags/${encodeURIComponent(r.tag_name)}`);
    if (tag.status !== 422 && tag.status !== 404) await want(tag, "delete an old backup's tag");
  }
  console.log(`Older than ${days} days: ${old.length} deleted.`);
}

async function deletePublic() {
  await proven();
  const token = process.env.GITHUB_TOKEN ?? "";
  const path = `/repos/${process.env.GITHUB_REPOSITORY}/actions/artifacts`;
  const mine = async () => (await pages(path, (r) => r.artifacts, token)).filter((a) => madeAt(a.name));
  const old = await mine();
  for (const a of old) {
    const res = await call("DELETE", `${path}/${a.id}`, { token });
    if (res.status !== 404) await want(res, "delete an old file");
  }
  const left = (await mine()).length;
  summary(`### Old backups\nDeleted from the public repository: **${old.length}**. Left: **${left}**.`);
  console.log(`Deleted ${old.length}, left ${left}.`);
  if (left) throw new Red(`${left} old files are still there. Run this again.`);
}

async function place() {
  if (!TOKEN) {
    warn(`This backup goes to the PUBLIC repository (encrypted), as before: BACKUP_REPO_TOKEN is not set yet. ${HELP}`);
    summary(`### ⚠️ The backup is still in the public repository\nIt is encrypted, but it belongs in a private place. Add \`BACKUP_REPO_TOKEN\`: ${HELP}.`);
    return put(process.env.GITHUB_OUTPUT, "place=public\n");
  }
  const until = await privateRepo();
  const day = /^\d{4}-\d\d-\d\d/.exec(until ?? "")?.[0];
  if (day) {
    const left = Math.floor((new Date(day) - NOW) / DAY);
    summary(`BACKUP_REPO_TOKEN stops working on **${day}** (${left} days).`);
    if (left < 21) warn(`BACKUP_REPO_TOKEN stops working in ${left} days. After that backups fail and no database change goes live. Make a new one: ${HELP}`);
  }
  put(process.env.GITHUB_OUTPUT, "place=private\n");
}

const [cmd, a, b] = process.argv.slice(2);
const steps = { place, upload: () => upload(a), download: () => download(a, b), "mark-proven": () => markProven(a), proven, prune: () => prune(Number(a)), "delete-public": deletePublic };
if (!steps[cmd]) {
  console.log(`Steps: ${Object.keys(steps).join(", ")}`);
  process.exit(2);
}
try {
  await steps[cmd]();
} catch (e) {
  const text = e instanceof Red ? e.message : `${e.name}: ${e.message}`;
  console.log(`::error title=Database backup::${text}`);
  summary(`### ❌ ${text}`);
  process.exit(1);
}
