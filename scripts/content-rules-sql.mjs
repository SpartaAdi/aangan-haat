// S-AUDIT 2a: prints the body of private.content_rule() from the one word list, src/lib/host/content.ts.
// Changed a list? Run `node scripts/content-rules-sql.mjs` and put the output in a NEW migration (create or replace);
// src/lib/host/content.test.ts fails until the newest migration that defines it matches.
import { CONTENT_RULES } from "../src/lib/host/content.ts";

console.log(`create or replace function private.content_rule(p text) returns text
language sql immutable set search_path = '' as $$
  select case p
${Object.entries(CONTENT_RULES).map(([k, v]) => `    when '${k}' then '${v}'`).join("\n")}
  end;
$$;`);
