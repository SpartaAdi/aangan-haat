// R5b · every address of every person, opened by everybody else (dev only, LOCAL Supabase): a stranger, another parent, other hosts.
// Looks in the whole answer of the server (what the screen shows and what only travels with it) for a child's name, a parent's
// name or number and a customer, and says who got to see somebody else's. Titles must name no child for anybody, and an answer
// with a person's data in it must never be kept by a cache.
//   node scripts/probes/links/leaks.mjs <base> <world.json from ui-audit --save> <crawl log with SHOW=1>
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const [base, world, log] = process.argv.slice(2);
const DB = process.env.LOCAL_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const sql = (q) => execFileSync("psql", [DB, "-X", "-q", "-t", "-A", "-c", q], { encoding: "utf8" }).trim().split("\n").filter(Boolean).map((l) => l.split("|"));
const { states } = JSON.parse(readFileSync(world, "utf8"));
const VIEWERS = ["guest", "parent", "waiter", "host", "foodHost", "svcHost", "madeHost"];
const cookie = Object.fromEntries(VIEWERS.map((v) => [v, (states[v]?.cookies ?? []).map((c) => `${c.name}=${c.value}`).join("; ")]));
const uid = (v) => {
  const parts = (states[v]?.cookies ?? []).filter((c) => /^sb-.*auth-token(\.\d+)?$/.test(c.name)).sort((a, b) => a.name.localeCompare(b.name)).map((c) => c.value).join("");
  if (!parts) return "";
  const raw = decodeURIComponent(parts);
  const session = JSON.parse(raw.startsWith("base64-") ? Buffer.from(raw.slice(7), "base64url").toString() : raw);
  return session.user?.id ?? JSON.parse(Buffer.from(session.access_token.split(".")[1], "base64url").toString()).sub;
};
const ids = Object.fromEntries(VIEWERS.map((v) => [v, uid(v)]));
// What is private, whose page it stands on, and whose own it is.
const facts = [
  ...sql(`select b.owner_id, s.parent_profile_id, s.child_first_name, s.parent_name, s.parent_phone from public.student s join public.business b on b.id = s.business_id where b.owner_id in ('${Object.values(ids).filter(Boolean).join("','")}')`)
    .flatMap(([o, p, child, parent, phone]) => [[o, p, child], [o, p, parent], [o, p, phone]]),
  ...sql(`select b.owner_id, null, f.customer_name from public.food_order f join public.business b on b.id = f.business_id union select b.owner_id, null, j.customer_name from public.catalog_job j join public.business b on b.id = j.business_id`),
].filter((f) => f[2] && f[2].length > 2);
const own = {};
for (const v of VIEWERS) {
  // Their own name on their own Profile is theirs, also when a customer in the test data has the same one.
  const name = ids[v] ? (sql(`select full_name from public.profile where id = '${ids[v]}'`)[0]?.[0] ?? "") : "";
  own[v] = new Set(facts.filter(([o, p, word]) => ids[v] && (o === ids[v] || p === ids[v] || name.includes(word))).map((f) => f[2]));
}
// A name everybody may read somewhere (a host called Meera and a mother called Meera) proves nothing.
const open = sql(`select full_name from public.profile where id in (select owner_id from public.business) union select name from public.business`).flat().join(" ");
const secrets = [...new Set(facts.map((f) => f[2]))].filter((s) => !open.includes(s));
const children = new Set(sql("select distinct child_first_name from public.student where child_first_name is not null").flat());
const find = (text, list) => list.filter((s) => new RegExp(`(?<![\\p{L}\\p{N}])${s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}\\p{N}])`, "u").test(text));

const paths = [...new Set(readFileSync(log, "utf8").split("\n").map((l) => l.match(/^(?:guest|parent|host|foodHost|svcHost|madeHost|admin) (\/\S*)$/)?.[1]).filter(Boolean))];
console.log(`${paths.length} addresses × ${VIEWERS.length} people, ${secrets.length} private words`);
if (!secrets.length) throw new Error("no private words found: the check would be blind");
const bad = [], kept = [], seen = Object.fromEntries(VIEWERS.map((v) => [v, 0]));
const jobs = paths.flatMap((p) => VIEWERS.map((v) => [p, v]));
await Promise.all(Array.from({ length: 6 }, async () => {
  for (let j; (j = jobs.pop()); ) {
    const [p, v] = j;
    let url = base + p, r;
    for (let i = 0; i < 6; i++) {
      r = await fetch(url, { headers: { cookie: cookie[v] }, redirect: "manual" });
      if (r.status < 300 || r.status > 399) break;
      url = new URL(r.headers.get("location"), url).href;
    }
    const text = await r.text();
    const hit = find(text, secrets);
    const mine = hit.filter((s) => own[v].has(s)), other = hit.filter((s) => !own[v].has(s));
    if (mine.length) seen[v]++;
    if (other.length) bad.push(`${v} reads ${other.slice(0, 4).join(", ")} at ${p}`);
    const head = [...text.matchAll(/<title>([^<]*)<|<meta[^>]+(?:og|twitter):(?:title|description)"[^>]*content="([^"]*)"/g)].map((m) => m[1] ?? m[2]).join(" · ");
    const kid = find(head, [...children].filter((s) => !open.includes(s)));
    if (kid.length) bad.push(`${v}: the title of ${p} names ${kid.join(", ")}: “${head.slice(0, 90)}”`);
    if (hit.length && !/no-store/.test(r.headers.get("cache-control") ?? "")) kept.push(`${v} ${p} (${r.headers.get("cache-control")})`);
  }
}));
console.log("screens on which each saw their own people (0 for a host = this check is blind):", JSON.stringify(seen));
for (const b of [...bad, ...kept.map((k) => `may be kept by a cache: ${k}`)].sort()) console.log(`  ✗ ${b}`);
console.log(bad.length + kept.length ? `${bad.length + kept.length} to look at` : "nothing leaks");
