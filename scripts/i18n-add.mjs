// Adds new keys to messages/en.json + messages/hi.json. NEVER overwrites an existing key (S5 lesson: a scripted edit
// once clobbered roster.daysTitle). Also records every English text in messages/en.baseline.json, which
// src/i18n/messages.test.ts checks: an existing English text that changes without being meant to fails the tests.
// Usage: node scripts/i18n-add.mjs new-keys.json   — file: { "en": { "a.b.c": "…" }, "hi": { "a.b.c": "…" } }
//        node scripts/i18n-add.mjs --baseline      — re-record the baseline after a deliberate wording change.
import { readFileSync, writeFileSync } from "node:fs";

const read = (f) => JSON.parse(readFileSync(f, "utf8"));
const write = (f, d) => writeFileSync(f, JSON.stringify(d, null, 2) + "\n");
const flatten = (o, p = "") =>
  Object.entries(o).reduce((acc, [k, v]) => {
    const key = p ? `${p}.${k}` : k;
    if (typeof v === "string") acc[key] = v;
    else Object.assign(acc, flatten(v, key));
    return acc;
  }, {});

const en = read("messages/en.json");
const hi = read("messages/hi.json");

if (process.argv[2] !== "--baseline") {
  const add = read(process.argv[2]);
  const enFlat = flatten(en);
  const keys = Object.keys(add.en ?? {});
  const missing = keys.filter((k) => !(k in (add.hi ?? {}))).concat(Object.keys(add.hi ?? {}).filter((k) => !keys.includes(k)));
  if (missing.length) throw new Error(`en/hi keys differ: ${missing.join(", ")}`);
  const clash = keys.filter((k) => k in enFlat || Object.keys(enFlat).some((x) => x.startsWith(`${k}.`)));
  if (clash.length) throw new Error(`refusing to overwrite existing keys: ${clash.join(", ")}`);
  const put = (tree, key, value) => {
    const parts = key.split(".");
    let node = tree;
    for (const p of parts.slice(0, -1)) {
      if (typeof node[p] === "string") throw new Error(`${key}: ${p} is a string, not a group`);
      node = node[p] ??= {};
    }
    node[parts.at(-1)] = value;
  };
  for (const k of keys) {
    put(en, k, add.en[k]);
    put(hi, k, add.hi[k]);
  }
  write("messages/en.json", en);
  write("messages/hi.json", hi);
  console.log(`added ${keys.length} keys`);
}
write("messages/en.baseline.json", flatten(read("messages/en.json")));
