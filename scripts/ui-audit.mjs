// S7b · UI audit (dev only, LOCAL Supabase). Seeds a realistic worst case, then visits every screen as a guest, a parent,
// a host and an admin, at 320 px in English and in Hindi with Bigger text, and records:
//   overflow (page wider than the screen) · tap targets under 44×44 · text under 14 px · transitions on properties other
//   than transform/opacity · axe-core WCAG 2 A/AA problems · a full-page screenshot.
// Usage (repo root, app built and running): node scripts/ui-audit.mjs http://localhost:3100 <out-dir> [--only=slug,slug]
//        [--envs=en-320,hi-big-320,en-big-320]   (V2a: before/after shots; default en-320 + hi-big-320)
//        [--flat]                                (V2a: screenshots as <out>/<slug>-<env>.png, no sub-folders)
//        R1 (redesign): [--browser=webkit]       (the iPhone's engine; default chromium)
//        [--envs=en-390,hi-big-320,en-1280]      (any width: <en|hi>[-big]-<px>)
//        [--data=normal]                         (3 batches × 12 students, short names, instead of the worst case)
//        [--save=f.json] [--load=f.json]         (keep the seeded people and screens; the next run signs nobody in)
//        [--workers=4] [--screen]                (screens at the same time · only what fits the first screen, not the full page)
// The worst-case data is the regression fixture for the next polish pass: long but real names (DB limits), Hindi, 0/1/many.
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHmac } from "node:crypto";
const require = createRequire(process.cwd() + "/package.json");
const engines = require("@playwright/test");
const { AxeBuilder } = require("@axe-core/playwright");

const base = process.argv[2];
const out = process.argv[3];
const only = (process.argv.find((a) => a.startsWith("--only=")) ?? "").slice(7).split(",").filter(Boolean);
const envsArg = (process.argv.find((a) => a.startsWith("--envs=")) ?? "").slice(7).split(",").filter(Boolean);
const flat = process.argv.includes("--flat");
const arg = (name, dflt = "") => (process.argv.find((a) => a.startsWith(`--${name}=`)) ?? `--${name}=${dflt}`).slice(name.length + 3);
const NORMAL = arg("data") === "normal";
const KID1 = NORMAL ? "Riya" : "Venkata Sai Lakshmi Narasimha";
const KID2 = "Om";
/** Seven digits, new each run, so the links of two runs never clash. */
const RUN = String(Math.floor(Math.random() * 9e6) + 1e6);
const workers = Number(arg("workers", "4"));
const firstScreen = process.argv.includes("--screen");
const saved = arg("load") ? JSON.parse(readFileSync(arg("load"), "utf8")) : null;
if (!base || !out) throw new Error("usage: node scripts/ui-audit.mjs <base-url> <out-dir>");
const DB = process.env.LOCAL_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const sql = (q) => execFileSync("psql", [DB, "-X", "-q", "-t", "-A", "-v", "ON_ERROR_STOP=1", "-c", q], { encoding: "utf8" }).trim();
const q = (s) => `'${String(s).replace(/'/g, "''")}'`;
const mob = () => `9${String(7 + Math.floor(Math.random() * 3))}${String(Math.floor(Math.random() * 1e8)).padStart(8, "0")}`;
const TODAY = new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);
const addDays = (d, n) => { const x = new Date(`${d}T00:00:00Z`); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const browser = await engines[arg("browser", "chromium")].launch();

function totp(base32, at = Date.now()) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = "";
  for (const ch of base32.replace(/=+$/, "").toUpperCase()) bits += alphabet.indexOf(ch).toString(2).padStart(5, "0");
  const key = Buffer.from(bits.match(/.{8}/g).map((b) => parseInt(b, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(at / 1000 / 30)));
  const h = createHmac("sha1", key).update(counter).digest();
  const o = h[h.length - 1] & 0xf;
  const n = ((h[o] & 0x7f) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3];
  return String(n % 1_000_000).padStart(6, "0");
}

/** `upTo: "name"`: a confirmed number, nothing else yet (R3a: the name screen). */
async function signIn(mobile, first, last, upTo) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true });
  await ctx.addCookies([{ name: "NEXT_LOCALE", value: "en", url: base }]);
  const p = await ctx.newPage();
  await p.goto(base + "/signin");
  await p.getByLabel("Mobile number").fill(mobile);
  await p.getByRole("button", { name: "Send code by SMS" }).click();
  await p.getByText("We sent a code to").waitFor();
  await p.getByLabel("Enter the 6-digit code").fill("123456");
  await p.waitForURL("**/signin/name");
  if (upTo === "name") return (await p.close(), { ctx, mobile });
  await p.getByLabel("First name").fill(first);
  await p.getByLabel("Last name").fill(last);
  // F3 (A7): the name is the first of two short screens; "Next" shows the choices.
  await p.getByTestId("signup-next").click();
  await p.getByTestId("signup-step2").waitFor();
  await p.getByLabel("I am 18 or older").check({ force: true });
  await p.getByLabel("I accept the Terms of Use and Privacy Notice").check({ force: true });
  await p.getByRole("button", { name: "Agree and continue" }).click();
  await p.waitForURL((u) => !u.pathname.startsWith("/signin"));
  await p.waitForLoadState("networkidle");
  await p.close();
  const id = sql(`select id from public.profile where phone = '91${mobile}'`);
  return { ctx, id, mobile };
}

async function seedAndList() {
// ---------------------------------------------------------------------------------------------------------------------
// Worst-case seed (realistic, at the database limits)
// ---------------------------------------------------------------------------------------------------------------------
const hostM = mob(), parentM = mob(), adminM = mob();
const host = await signIn(hostM, ...(NORMAL ? ["Meera", "Joshi"] : ["Venkatalakshmi", "Subrahmanyam-Raghunathan"]));
const parent = await signIn(parentM, ...(NORMAL ? ["Neha", "Verma"] : ["Thirumalai", "Ramachandran Iyengar"]));
sql(`update public.profile set full_name = '${NORMAL ? "Meera Joshi" : "Venkatalakshmi Subrahmanyam-Raghunathan"}', roles = '{resident,host}', last_mode = 'host', tower_id = (select id from public.tower where code = 'B24'), flat_no = 'B24-1204', flat_status = 'verified' where id = '${host.id}'`);
sql(`update public.profile set tower_id = (select id from public.tower where code = 'A6'), flat_no = 'A6-302', flat_status = 'verified' where id = '${parent.id}'`);
// R3a: two people who stopped halfway: one before the name screen, one with a name but no yes.
const halfway = await signIn(mob(), "", "", "name");
const unticked = await signIn(mob(), "", "", "name");
sql(`update public.profile set full_name = 'Asha Menon' where phone = '91${unticked.mobile}'`);
const BIO = NORMAL ? "Kathak for children, twenty-two years on stage. Small groups. Parents may sit in the first two classes." : "Bharatanatyam and Carnatic vocal classes for children and adults, taught at home in B24 by a teacher with twenty-two years of stage and teaching experience. Small groups of six to ten, separate beginner and intermediate batches, annual recital in the clubhouse. Parents may sit in the first two classes. Please bring a water bottle, wear comfortable cotton clothes and practise ten minutes a day at home. Fees are monthly; sibling discount available. Ask me anything on WhatsApp before joining.";
const PAGE = NORMAL ? "Meera's Kathak Studio" : "Venkatalakshmi's Bharatanatyam & Carnatic Vocal Academy B24";
const biz = sql(`insert into public.business (owner_id, type, category, name, location_kind, tower_id, audience, bio, timings_note, upi_id)
  values ('${host.id}', 'class', 'dance', ${q(PAGE)}, 'tower', (select id from public.tower where code = 'B24'), '{5-7,8-10,11-13,adults}', ${q(BIO)},
          ${NORMAL ? "'Weekdays after school', 'meera.dance@okbank'" : "'Weekdays after school, weekends mornings; no classes on festival days and during school exams', 'venkatalakshmi.subrahmanyam.raghunathan@okhdfcbank'"}) returning id`);
sql(`update public.business set host_states_at = now(), host_states = '{first_aid,smoke_free,separate_area,parents_watch}', host_answers = '{"smoke_free":true,"pets":false,"air_purifier":false,"camera":true,"first_aid":true,"separate_area":true,"parents_watch":true}', status = 'live', published_at = now() where id = '${biz}'`);
const code = sql(`select page_code from public.business where id = '${biz}'`);
// A second class page (draft) so the page switcher shows.
if (NORMAL) sql(`insert into public.business (owner_id, type, category, category_other, name, location_kind, tower_id, audience, bio)
  values ('${host.id}', 'class', 'other', 'Shlokas', 'Sanskrit Shlokas', 'clubhouse', null, '{everyone}', 'Shlokas.')`);
else sql(`insert into public.business (owner_id, type, category, category_other, name, location_kind, tower_id, audience, bio)
  values ('${host.id}', 'class', 'other', 'Sanskrit shlokas and Vedic chanting', 'Sanskrit Shlokas', 'clubhouse', null, '{everyone}', 'Shlokas.')`);
const B1 = NORMAL ? "Beginners" : "Bharatanatyam Beginners — Saturday & Sunday Morning Batch";
const dow = ((new Date(`${TODAY}T00:00:00Z`).getUTCDay() + 6) % 7) + 1;
const daysFrom = (d) => `{${[0, 2, 4].map((n) => ((d - 1 + n) % 7) + 1).sort().join(",")}}`;
const newBatch = (name, days, from, to, age, seats, fee) => sql(`insert into public.batch (business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle)
  values ('${biz}', ${q(name)}, '${days}', '${from}', '${to}', '${age}', ${seats}, ${fee}, 'monthly') returning id`);
const batch = NORMAL ? newBatch(B1, daysFrom(dow), "17:00", "18:00", "8-10", 14, 1500) : sql(`insert into public.batch (business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle, day_times, fee_by_days)
  values ('${biz}', ${q(B1)}, '{1,2,3,4,5,6,7}', '06:30', '07:30', '8-10', 60, 100000, 'monthly', '{"6": ["09:30", "11:00"], "7": ["09:30", "11:00"]}', '{"1": 25000, "2": 45000, "3": 60000}') returning id`);
const more = NORMAL ? [newBatch("Intermediate", daysFrom(dow), "18:15", "19:15", "11-13", 14, 1800), newBatch("Grown-ups", daysFrom((dow % 7) + 1), "07:00", "08:00", "adults", 12, 2000)] : [];
// Second batch: 1 seat, free, per class (the "Free" and "1 seat" cases).
if (!NORMAL) sql(`insert into public.batch (business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle)
  values ('${biz}', 'Vocal', '{2,4}', '17:00', '18:00', 'adults', 1, 0, 'per_session') returning id`);
const kids = NORMAL
  ? [[KID1, "Neha Verma", parentM, parent.id], ["Kabir", "Anita Rao", mob(), null], [null, "Gurpreet Kaur", mob(), null],
     ...["Aarav", "Diya", "Ishaan", "Kiara", "Vihaan", "Anaya", "Dev", "Myra", "Zoya"].map((k, i) => [k, ["Asha", "Ritu", "Sunil", "Kavya", "Rohit", "Pooja", "Manish", "Farah", "Leena"][i], mob(), null])]
  : [
      [KID1, "Thirumalai Ramachandran Iyengar", parentM, parent.id],
      [KID2, "Thirumalai Ramachandran Iyengar", parentM, parent.id],
      ["Aadhya", "Priyadarshini Chandrasekharan-Venkataraman", mob(), null],
      [null, "Gurpreet Kaur", mob(), null],
      ["Zoya", null, mob(), null],
    ];
if (!NORMAL) for (let i = 0; i < 25; i++) kids.push([["Aarav", "Diya", "Ishaan", "Kiara", "Vihaan"][i % 5] + (i > 4 ? ` ${String.fromCharCode(65 + i)}` : ""), `Parent ${i}`, mob(), null]);
const enrol = (batchId, [child, par, ph, pid], days) =>
  sql(`with s as (insert into public.student (business_id, parent_phone, parent_name, child_first_name, age_band, parent_profile_id, consent_state)
         values ('${biz}', '${ph}', ${par ? q(par) : "null"}, ${child ? q(child) : "null"}, '8-10', ${pid ? `'${pid}'` : "null"}, ${pid ? "'parent_confirmed'" : "'host_only'"}) returning id)
       insert into public.enrollment (batch_id, student_id, joined_on) select '${batchId}', s.id, '${addDays(TODAY, -days)}' from s`);
for (const kid of kids) enrol(batch, kid, 75);
const NAMES2 = ["Advik", "Sara", "Reyansh", "Tara", "Arjun", "Nitya", "Yash", "Ira", "Rudra", "Meher", "Kunal", "Pihu"];
for (const b of more) for (const n of NAMES2) enrol(b, [n, `${n}'s parent`, mob(), null], 60);
const enr = sql(`select e.id from public.enrollment e join public.student s on s.id = e.student_id where e.batch_id = '${batch}' and s.child_first_name = ${q(KID1)}`);
sql(`update public.enrollment set discount_pct = 15, discount_reason = '${NORMAL ? "sibling" : "Second child · joined in the first week"}' where id = '${enr}'`);
sql(`update public.enrollment set discount_off = 12500, discount_reason = 'sibling' where id = (select e.id from public.enrollment e join public.student s on s.id = e.student_id where e.batch_id = '${batch}' and s.child_first_name = 'Om')`);
if (!NORMAL) sql(`update public.enrollment set status = 'trial' where id in (select e.id from public.enrollment e join public.student s on s.id = e.student_id where e.batch_id = '${batch}' and s.child_first_name like 'Kiara%' )`);
// Attendance: last 60 days, mixed.
sql(`insert into public.attendance (batch_id, enrollment_id, student_id, session_date, status, absent_reason, reason_by, marked_by)
     select '${batch}', e.id, e.student_id, d::date, case when random() < 0.2 then 'absent' else 'present' end, null, null, '${host.id}'
       from public.enrollment e, generate_series('${addDays(TODAY, -60)}'::date, '${addDays(TODAY, -1)}'::date, interval '1 day') d
      where e.batch_id = '${batch}' and e.status = 'active' and random() < 0.9 on conflict do nothing`);
// Today: half marked.
if (!NORMAL) sql(`insert into public.attendance (batch_id, enrollment_id, student_id, session_date, status, marked_by)
     select '${batch}', e.id, e.student_id, '${TODAY}', 'present', '${host.id}' from public.enrollment e where e.batch_id = '${batch}' and e.status = 'active' and random() < 0.5 on conflict do nothing`);
// Notices: late today, absent (sick), leave for 3 weeks.
const ns = sql(`select e.id || ',' || e.student_id from public.enrollment e where e.batch_id = '${batch}' and e.status = 'active' limit ${NORMAL ? 1 : 3}`).split("\n");
const kinds = NORMAL ? [["absent", TODAY, TODAY, "sick"]] : [["late", TODAY, TODAY, null], ["absent", TODAY, TODAY, "sick"], ["leave", addDays(TODAY, 1), addDays(TODAY, 21), "travel"]];
ns.forEach((r, i) => { const [e, s] = r.split(","); const [k, f, t, why] = kinds[i]; sql(`insert into public.attendance_notice (business_id, batch_id, enrollment_id, student_id, kind, date_from, date_to, reason) values ('${biz}', '${batch}', '${e}', '${s}', '${k}', '${f}', '${t}', ${why ? q(why) : "null"})`); });
if (!NORMAL) sql(`insert into public.batch_time_change (batch_id, session_date, start_time, end_time) values ('${batch}', '${addDays(TODAY, 2)}', '19:30', '21:00'), ('${batch}', '${TODAY}', '07:00', '08:30')`);
// S13c: Scheduling on; today also has a 2nd class (part marked) and a class for chosen students (the longest names).
if (!NORMAL) sql(`insert into public.host_tool (profile_id, tool, enabled) values ('${host.id}', 'scheduling', true) on conflict do nothing`);
const slotOf = (from, to, picked) => sql(`insert into public.batch_extra_slot (batch_id, session_date, start_time, end_time, picked_only, created_by) values ('${batch}', '${TODAY}', '${from}', '${to}', ${picked}, '${host.id}') returning id`);
const slot2 = NORMAL ? "" : slotOf("18:00", "19:15", false);
const slot3 = NORMAL ? "" : slotOf("20:00", "21:30", true);
if (!NORMAL) sql(`insert into public.extra_slot_student (slot_id, enrollment_id) select '${slot3}', e.id from public.enrollment e where e.batch_id = '${batch}' order by e.id = '${enr}' desc, e.id limit 4`);
if (!NORMAL) sql(`insert into public.attendance_extra (slot_id, enrollment_id, student_id, batch_id, session_date, status, marked_by)
     select '${slot2}', e.id, e.student_id, '${batch}', '${TODAY}', case when e.id = '${enr}' then 'present' else 'absent' end, '${host.id}' from public.enrollment e where e.batch_id = '${batch}' and e.status = 'active' order by e.id = '${enr}' desc, e.id limit 6`);
// S13c run 2: the first class is full (30 children, 30 seats) with a waitlist (one waiting, one offered), and "Vocal"
// is full too. A pause on Om's fee. The 3-week leave above also shows the "Pause the fee?" offer.
if (!NORMAL) sql(`update public.batch set capacity = (select count(*) from public.enrollment e where e.batch_id = '${batch}' and e.status <> 'left') where id = '${batch}'`);
const waiter = await signIn(mob(), "Priyadarshini", "Chandrasekharan-Venkataraman");
if (!NORMAL) sql(`insert into public.waitlist_entry (business_id, batch_id, profile_id, for_self, child_first_name, age_band, child_key, status, offered_at) values
  ('${biz}', '${batch}', '${parent.id}', false, 'Venkata Subrahmanya Sharma', '8-10', 'k1', 'offered', now()),
  ('${biz}', '${batch}', '${waiter.id}', false, 'Aadhya', '5-7', 'k2', 'waiting', null)`);
const enrOm = sql(`select e.id from public.enrollment e join public.student s on s.id = e.student_id where e.batch_id = '${batch}' and s.child_first_name = 'Om'`);
const M = TODAY.slice(0, 7);
if (!NORMAL) sql(`insert into public.fee_pause (enrollment_id, month, date_from, date_to, created_by) values ('${enrOm}', '${M}-01', '${M}-08', '${M}-16', '${host.id}')`);
// Other live listings for Home (food, services, made, event; no photos).
const others = [
  ["class", "tuition", "Maths & Science Tuition for Classes 6–10 (CBSE & ICSE)"],
  ["service", "tailoring", "Blouse stitching, alterations and fall-pico"],
  ["made", "candles", "Diyas"],
  ["event", "other", "Diwali Rangoli & Lantern-making Workshop for Families"],
];
for (const [type, cat, name] of others) {
  const oid = sql(`insert into auth.users (id, phone, phone_confirmed_at, aud, role) values (gen_random_uuid(), '91${mob()}', now(), 'authenticated', 'authenticated') returning id`);
  sql(`update public.profile set full_name = 'Meenakshisundaram Natarajan' where id = '${oid}'`);
  sql(`insert into public.business (owner_id, type, category, category_other, name, location_kind, tower_id, audience, bio, timings_note, host_states_at, status, published_at)
       values ('${oid}', '${type}', '${cat}', ${cat === "other" ? q("Festival workshops for families") : "null"}, ${q(name)}, 'tower', (select id from public.tower where code = 'A1'), '{everyone}', ${q(BIO.slice(0, 200))}, 'Every day', now(), 'live', now())`);
}
// Fees: the parent says paid on one; another paid; one waived.
const feesOf = (uid) => `set local role authenticated; select set_config('request.jwt.claims', json_build_object('sub', '${uid}', 'role', 'authenticated')::text, true);`;
execFileSync("psql", [DB, "-X", "-q", "-v", "ON_ERROR_STOP=1", "-c", `begin; ${feesOf(host.id)} select public.fees_month('${biz}', date_trunc('month', '${TODAY}'::date)::date); commit;`]);
sql(`update public.due set parent_said_at = now() where enrollment_id = '${enr}'`);
sql(`update public.due set status = 'paid', paid_method = 'cash', marked_at = now(), marked_by = '${host.id}' where id in (select id from public.due where business_id = '${biz}' and status = 'due' and parent_said_at is null limit 8)`);
sql(`update public.due set status = 'waived', marked_at = now() where id in (select id from public.due where business_id = '${biz}' and status = 'due' and parent_said_at is null limit 1)`);
// Parent: a grievance with a long reply.
sql(`insert into public.grievance (profile_id, body, status, reply_note, acknowledged_at) values ('${parent.id}', 'The listing for the tiffin service says no onion and garlic but my order had both. Please check with the host.', 'acknowledged', 'Thank you. We have spoken to the host and asked them to mark every dish clearly. We will close this in two days.', now())`);

// V2a: trials on (the trial sheet), a food / service / made page with items, a tiffin invite, a parent invite, a claim
// link, published ideas. Names at the database limits where it matters.
sql(`update public.business set offers_trial = true where id = '${biz}'`);
// V2b: the food / service / made owners sign in too, so their host screens get shots.
const hostOf = async (first, last, tower) => {
  const h = await signIn(mob(), first, last);
  sql(`update public.profile set full_name = ${q(`${first} ${last}`)}, roles = '{resident,host}', last_mode = 'host', tower_id = (select id from public.tower where code = '${tower}'), flat_no = '${tower}-1203', flat_status = 'verified' where id = '${h.id}'`);
  return h;
};
const foodHost = await hostOf("Annapoorna", "Krishnamoorthy", "A5");
const svcHost = await hostOf("Rukmini", "Venkataraghavan", "B7");
const madeHost = await hostOf("Meenakshi", "Sundaresan", "A2");
const foodOwner = foodHost.id;
const food = sql(`insert into public.business (owner_id, type, category, name, location_kind, tower_id, audience, bio, timings_note, host_answers, host_states_at, fssai_no, fssai_status, status, published_at)
  values ('${foodOwner}', 'food', 'cakes_bakes', 'Annapoorna''s Home Kitchen — Tiffin, Cakes & Festive Sweets', 'tower', (select id from public.tower where code = 'A5'), '{everyone}',
          ${q(BIO.slice(0, 200))}, 'Pickup after 5 PM', '{"smoke_free": true, "pets": false, "air_purifier": false, "camera": false}', now(), '12345678901234', 'checked', 'live', now()) returning id`);
sql(`insert into public.menu_item (business_id, name, price_paise, veg_mark, allergens) values
  ('${food}', 'Eggless whole-wheat jaggery plum cake (500 g)', 60000, 'veg', '{gluten,milk,tree_nuts}'),
  ('${food}', 'Kesar kulfi', 8000, 'veg', '{milk}'),
  ('${food}', 'Egg puffs', 2500, 'egg', '{egg,gluten}')`);
const plan = sql(`insert into public.tiffin_plan (business_id, name, meals_per_day, days, price_paise) values ('${food}', 'Lunch tiffin', 1, '{1,2,3,4,5,6}', 300000) returning id`);
const TIFFIN_TOKEN = `v2aShotsTiffinInviteToken${RUN}`;
sql(`insert into public.tiffin_subscriber (plan_id, business_id, first_name, tower_id, start_on, invite_hash, invite_expires_at)
  values ('${plan}', '${food}', 'Thirumalai', (select id from public.tower where code = 'A6'), '${TODAY}', private.token_hash('${TIFFIN_TOKEN}'), now() + interval '30 days')`);
const svc = sql(`insert into public.business (owner_id, type, category, name, location_kind, tower_id, audience, bio, timings_note, host_states_at, status, published_at)
  values ('${svcHost.id}', 'service', 'tailoring', 'Blouse stitching, alterations and fall-pico by Rukmini', 'tower', (select id from public.tower where code = 'B7'), '{everyone}', ${q(BIO.slice(0, 200))}, 'Every day', now(), 'live', now()) returning id`);
sql(`insert into public.catalog_item (business_id, kind, name, price_paise, unit, note) values
  ('${svc}', 'service', 'Blouse stitching with lining and princess cut', 45000, 'per blouse', 'Bring your own fabric'),
  ('${svc}', 'service', 'Fall-pico', 6000, 'per saree', null)`);
const made = sql(`insert into public.business (owner_id, type, category, name, location_kind, tower_id, audience, bio, timings_note, host_states_at, status, published_at)
  values ('${madeHost.id}', 'made', 'candles', 'Hand-painted clay diyas and soy candles', 'tower', (select id from public.tower where code = 'A2'), '{everyone}', ${q(BIO.slice(0, 200))}, 'Every day', now(), 'live', now()) returning id`);
sql(`insert into public.catalog_item (business_id, kind, name, price_paise, unit, stock) values ('${made}', 'made', 'Set of 12 hand-painted diyas', 24000, 'per set', 3)`);
sql(`insert into public.catalog_item (business_id, kind, name, price_paise, unit, lead_days) values ('${made}', 'made', 'Soy candle in a brass urli', 99900, null, 5)`);
// V2b: orders / jobs so prep list, payments, Today tile notes and How it's going show numbers. Unpaid on purpose in
// three windows (today, 20 days ago, 40 days ago) plus an upcoming pre-order, so the "Unpaid" rules can be compared.
const logOrder = (biz, table, dayCol, lineTable, fk, itemTable, itemFk, day, qty, name, paid) => {
  const id = sql(`insert into public.${table} (business_id, customer_name, tower_id, customer_flat, ${dayCol}${paid ? ", paid_method, paid_at" : ""})
    values ('${biz}', ${q(name)}, (select id from public.tower where code = 'B14'), '1203', '${day}'${paid ? ", 'upi', now()" : ""}) returning id`);
  sql(`insert into public.${lineTable} (${fk}, ${itemFk}, item_name, price_paise, qty)
    select '${id}', i.id, i.name, i.price_paise, ${qty} from public.${itemTable} i where i.business_id = '${biz}' order by i.created_at limit 1`);
};
const LONG = "Priyadarshini Chandrasekharan";
for (const [day, qty, paid] of [[TODAY, 12, false], [TODAY, 3, true], [TODAY, 1, false], [addDays(TODAY, -20), 2, false], [addDays(TODAY, -40), 4, false], [addDays(TODAY, 3), 6, false]]) {
  logOrder(food, "food_order", "pickup_on", "food_order_line", "order_id", "menu_item", "menu_item_id", day, qty, LONG, paid);
  logOrder(svc, "catalog_job", "job_on", "catalog_job_line", "job_id", "catalog_item", "item_id", day, Math.min(qty, 9), LONG, paid);
}
logOrder(made, "catalog_job", "job_on", "catalog_job_line", "job_id", "catalog_item", "item_id", TODAY, 2, LONG, false);
const codeOf = (id) => sql(`select page_code from public.business where id = '${id}'`);
const foodCode = codeOf(food), svcCode = codeOf(svc), madeCode = codeOf(made);
const JOIN_TOKEN = `v2aShotsJoinInviteToken00${RUN}`;
sql(`insert into public.roster_invite (student_id, token_hash, created_by, expires_at)
  select s.id, private.token_hash('${JOIN_TOKEN}'), '${host.id}', now() + interval '30 days' from public.student s where s.business_id = '${biz}' and s.child_first_name = '${NORMAL ? "Kabir" : "Aadhya"}'`);
const CLAIM_TOKEN = `v2aShotsClaimToken0000000${RUN}`;
const draft = sql(`select id from public.business where owner_id = '${host.id}' and name = 'Sanskrit Shlokas'`);
sql(`insert into public.claim_token (business_id, token_hash, created_by, expires_at) values ('${draft}', private.token_hash('${CLAIM_TOKEN}'), '${host.id}', now() + interval '7 days')`);
sql(`update public.idea set status = 'published', published_at = coalesce(published_at, now())`);
const ideaSlug = sql(`select slug from public.idea order by slug limit 1`);

// Admin (email + TOTP like admin.spec).
const admin = await signIn(adminM, "Aditya", "Admin");
sql(`update public.profile set roles = '{resident,admin}' where id = '${admin.id}'`);
let adminOk = false;
try {
  const p = await admin.ctx.newPage();
  await p.goto(base + "/admin");
  const address = `audit-${adminM}@example.com`;
  await p.getByLabel("Email").fill(address);
  await p.getByRole("button", { name: "Send a code to this email" }).click();
  await p.getByText(`We sent a 6-digit code to ${address}.`).waitFor();
  const MAILPIT = process.env.MAILPIT_URL ?? "http://127.0.0.1:54334";
  let codeText = "";
  for (let i = 0; i < 20 && !codeText; i++) {
    const res = await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:${address}`)}`).then((r) => r.json());
    const id = res.messages?.[0]?.ID;
    if (id) codeText = ((await fetch(`${MAILPIT}/api/v1/message/${id}`).then((r) => r.json())).Text.match(/\b(\d{6})\b/) ?? [])[1] ?? "";
    if (!codeText) await new Promise((r) => setTimeout(r, 500));
  }
  await p.getByLabel("Code from the email").fill(codeText);
  await p.getByRole("button", { name: "Add this email" }).click();
  await p.getByRole("button", { name: "Show the QR code" }).click();
  const secret = (await p.locator("code").innerText()).trim();
  await p.getByLabel("6-digit code").fill(totp(secret));
  await p.getByRole("button", { name: "Confirm and open the console" }).click();
  await p.getByRole("heading", { name: "Home", level: 1 }).waitFor();
  await p.close();
  adminOk = true;
} catch (e) {
  console.error("admin sign-in failed (admin screens skipped):", String(e).slice(0, 200));
}

// R3a: a new weekly time that waits for Monday, so the cards show their "From Mon, 28 Dec" line.
sql(`set role authenticated; select set_config('request.jwt.claims', '{"sub":"${host.id}","role":"authenticated"}', false); select public.batch_time_weekly('${NORMAL ? more[0] : batch}', ${NORMAL ? "null" : "6"}, '10:15', '11:45')`);

// R1: events (coming, over, cancelled, a competition with a result), levels, offers and stars, so their screens get shots.
sql(`update private.app_setting set value = 'on' where key in ('events', 'competitions', 'levels_badges', 'ratings', 'recommendations', 'families_campaigns')`);
sql(`insert into public.host_tool (profile_id, tool, enabled) select '${host.id}', t, true from unnest('{events,levels_badges,families_campaigns}'::text[]) t on conflict (profile_id, tool) do update set enabled = true`);
const newEvent = (name, off, extra = {}) => sql(`insert into public.event (business_id, name, about, kind, start_date, end_date, start_time, end_time, place, age_band, seats, price, status, cancelled_at, competition)
  values ('${biz}', ${q(name)}, 'Bring a dupatta and water. Parents may stay and watch.', 'event', '${addDays(TODAY, off)}', '${addDays(TODAY, off)}', '17:00', '19:00', 'clubhouse', '8-10', 40, 200, '${extra.off ? "cancelled" : "on"}', ${extra.off ? "now()" : "null"}, ${!!extra.competition}) returning id`);
const evNext = newEvent(NORMAL ? "Winter dance evening" : "Tulip Violet Winter Festival: Dance, Music and Food Evening", 9);
const evOver = newEvent("Diwali practice", -6);
const evOff = newEvent("Terrace rehearsal", 4, { off: true });
const evWon = newEvent("Kathak competition", -3, { competition: true });
for (const e of [evNext, evOver, evOff]) sql(`insert into public.event_rsvp (event_id, profile_id, answer, adults, children) values ('${e}', '${parent.id}', 'going', 1, 1)`);
const wonBy = sql(`insert into public.event_rsvp (event_id, profile_id, answer, adults, children) values ('${evWon}', '${parent.id}', 'going', 1, 1) returning id`);
const entry = sql(`insert into public.event_entry (rsvp_id, child_first_name, text_version, locale, result, result_on) values ('${wonBy}', 'Riya', 'child-4', 'en', 'first', '${TODAY}') returning id`);
["First steps", "Hands and footwork", "On stage"].forEach((n, i) => sql(`insert into public.batch_level (batch_id, sort, name) values ('${batch}', ${i + 1}, ${q(n)})`));
sql(`insert into public.progress_consent (enrollment_id, profile_id, text_version, locale) values ('${enr}', '${parent.id}', 'child-3', 'en') on conflict do nothing;
     insert into public.student_level select '${enr}', l.id, '${TODAY}' from public.batch_level l where l.batch_id = '${batch}' and l.sort <= 2;`);
for (const [i, stars] of [5, 5, 4, 5, 4, 5].entries()) {
  const id = i ? sql(`insert into auth.users (id, phone, phone_confirmed_at, aud, role) values (gen_random_uuid(), '91${mob()}', now(), 'authenticated', 'authenticated') returning id`) : parent.id;
  sql(`insert into public.page_rating (business_id, profile_id, overall, teaching) values ('${biz}', '${id}', ${stars}, ${stars})`);
}

// ---------------------------------------------------------------------------------------------------------------------
// Screens
// ---------------------------------------------------------------------------------------------------------------------
const guest = null;
const list = [
  ["home-first", guest, "/", { firstVisit: true }],
  ["onboarding-host", guest, "/onboarding/host"],
  ["signin", guest, "/signin?next=%2Fsaved"],
  ["signin-first", guest, "/signin", { firstVisit: true }],
  ["signin-google", guest, "/signin", { cookie: ["ah_go", "1"] }],
  ["signin-faceid", guest, "/signin", { cookie: ["ah_pk", "1"] }],
  ["signin-host", guest, "/signin?as=host"],
  ["signin-name", null, "/signin/name", { as: "halfway" }],
  ["signin-consent", null, "/signin/consent", { as: "unticked" }],
  ["waitlist-first", guest, `/waitlist/${batch}`, { firstVisit: true }],
  ["join-first", guest, `/join/${JOIN_TOKEN}`, { firstVisit: true }],
  ["claim-first", guest, `/claim/${CLAIM_TOKEN}`, { firstVisit: true }],
  ["tiffin-first", guest, `/tiffin/${TIFFIN_TOKEN}`, { firstVisit: true }],
  ["signin-email", guest, "/signin/email"],
  ["home-guest", guest, "/"],
  ["public-page", guest, `/p/${code}`],
  ["privacy", guest, "/privacy"],
  ["terms", guest, "/terms"],
  ["contact", guest, "/contact"],
  ["offline", guest, "/~offline"],
  ["search", guest, "/search?q=dance"],
  ["filters", guest, "/", { click: '[data-testid="more-filters"]' }],
  ["trial-sheet", null, `/p/${code}`, { as: "parent", click: '[data-testid="trial-book"]' }],
  ["food-page", guest, `/p/${foodCode}`],
  ["food-order-sheet", null, `/p/${foodCode}`, { as: "parent", click: '[data-testid="food-order"]' }],
  ["service-page", guest, `/p/${svcCode}`],
  ["made-page", guest, `/p/${madeCode}`],
  ["catalog-request-sheet", null, `/p/${svcCode}`, { as: "parent", click: '[data-testid="catalog-request"]' }],
  ["tiffin-invite", null, `/tiffin/${TIFFIN_TOKEN}`, { as: "parent" }],
  ["join", guest, `/join/${JOIN_TOKEN}`],
  ["claim", guest, `/claim/${CLAIM_TOKEN}`],
  ["ideas", null, "/ideas", { as: "parent" }],
  ["idea", null, `/ideas/${ideaSlug}`, { as: "parent" }],
  ["updates", null, "/updates", { as: "parent" }],
  ["profile-settings", null, "/profile/settings", { as: "parent" }],
  ["profile-alerts", null, "/profile/alerts", { as: "parent" }],
  ["home", parent, "/"],
  ["saved", parent, "/saved"],
  ["activities", parent, "/activities"],
  ["class", parent, `/activities/${enr}`],
  ["profile", parent, "/profile"],
  ["profile-flat", parent, "/profile/flat"],
  ["profile-help", parent, "/profile/help"],
  ["profile-legal", parent, "/profile/legal"],
  ["terms-from-legal", parent, "/terms?from=legal"],
  ["profile-name", parent, "/profile/name"],
  ["today", host, "/host/today"],
  ["your-page", host, "/host"],
  ["pages", host, "/host/pages"],
  ["batches", host, "/host/batches"],
  ["batch", host, `/host/batches/${batch}`],
  ["batch-add", host, `/host/batches/${batch}/add`],
  ["batch-edit", host, `/host/batches/${batch}/edit`],
  ["batch-new", host, "/host/batches/new"],
  ["batch-time", host, `/host/batches/${batch}/time`],
  ["attendance", host, `/host/attendance/${batch}/${TODAY}`],
  ["attendance-tell", host, `/host/attendance/${batch}/${TODAY}/tell`],
  // S13c: the 2nd class, its absent list, a chosen-students class, the picker, and the Extra class form with a problem.
  ["attendance-slot", host, `/host/attendance/${batch}/${TODAY}/class/${slot2}`],
  ["attendance-slot-tell", host, `/host/attendance/${batch}/${TODAY}/class/${slot2}/tell`],
  ["attendance-chosen", host, `/host/attendance/${batch}/${TODAY}/class/${slot3}`],
  ["attendance-pick", host, "/host/attendance?pick=1"],
  ["extra-chosen", host, `/host/today/extra?batch=${batch}&d=${addDays(TODAY, 1)}&w=some`],
  ["extra-whole", host, `/host/today/extra?batch=${batch}&d=${addDays(TODAY, 1)}`],
  ["message", host, `/host/message?batch=${batch}`],
  ["message-no-class", host, `/host/message?kind=cancel&batch=${batch}`],
  ["message-holiday", host, `/host/message?kind=holiday&batch=${batch}`],
  ["fees", host, "/host/fees"],
  // S13c run 2
  ["waitlist-host", host, `/host/batches/${batch}/waitlist`],
  ["waitlist-over", host, `/host/batches/${batch}/waitlist?over=${sql(`select id from public.waitlist_entry where batch_id = '${batch}' and status = 'offered'`)}&live=31&cap=30`],
  ["waitlist-join", waiter, `/waitlist/${batch}`],
  ["waitlist-done", waiter, `/waitlist/${batch}?done=1`],
  ["waitlist-guest", null, `/waitlist/${batch}`],
  ["pause", host, `/host/fees/pause?e=${enrOm}&m=${M}`],
  ["pause-none", host, `/host/fees/pause?e=${enrOm}&m=${M}&from=${M}-01&to=${M}-28`],
  ["pause-said", host, `/host/fees/pause?e=${enr}&m=${M}`],
  ["host-bio", host, "/host/bio"],
  ["host-photos", host, "/host/photos"],
  ["host-poster", host, "/host/poster"],
  ["host-publish", host, "/host/publish"],
  ["host-states", host, "/host/states"],
  ["host-when", host, "/host/when"],
  ["host-profile", host, "/profile"],
  ["host-more", host, "/host/more"],
  ["host-more-tools", host, "/host/more/tools"],
  // V2b: the rest of the class host screens, then food, service and made-at-home host screens.
  ["host-message", host, "/host/message"],
  ["host-trials", host, "/host/trials"],
  ["host-trial", host, "/host/trial"],
  ["today-add", host, "/host/today/add"],
  ["today-extra", host, "/host/today/extra"],
  ["attendance-list", host, "/host/attendance"],
  ["host-insights", host, "/host/insights"],
  ["host-tips", host, "/host/tips"],
  ["food-today", foodHost, "/host/today"],
  ["food-your-page", foodHost, "/host"],
  ["food-menu", foodHost, "/host/food/menu"],
  ["food-menu-item", foodHost, "/host/food/menu/item"],
  ["food-fssai", foodHost, "/host/food/fssai"],
  ["food-declaration", foodHost, "/host/food/declaration"],
  ["food-orders", foodHost, "/host/food/orders"],
  ["food-orders-new", foodHost, "/host/food/orders/new"],
  ["food-payments", foodHost, "/host/food/payments"],
  ["food-message", foodHost, "/host/food/message"],
  ["food-drop", foodHost, "/host/food/drop"],
  ["food-tiffin", foodHost, "/host/food/tiffin"],
  ["food-tiffin-plan", foodHost, "/host/food/tiffin", { click: "details summary", show: '[data-testid="plan-day-7"]' }],
  ["food-insights", foodHost, "/host/insights"],
  ["svc-today", svcHost, "/host/today"],
  ["svc-your-page", svcHost, "/host"],
  ["svc-catalog", svcHost, "/host/catalog"],
  ["svc-item", svcHost, "/host/catalog/item"],
  ["svc-away", svcHost, "/host/catalog/away"],
  ["svc-jobs", svcHost, "/host/catalog/jobs"],
  ["svc-jobs-new", svcHost, "/host/catalog/jobs/new"],
  ["svc-payments", svcHost, "/host/catalog/payments"],
  ["svc-share", svcHost, "/host/catalog/share"],
  ["svc-insights", svcHost, "/host/insights"],
  ["made-today", madeHost, "/host/today"],
  ["made-catalog", madeHost, "/host/catalog"],
  ["made-jobs", madeHost, "/host/catalog/jobs"],
  ["made-payments", madeHost, "/host/catalog/payments"],
  // R1: screens no earlier run had a picture of.
  ["event", parent, `/event/${evNext}`],
  ["event-over", parent, `/event/${evOver}`],
  ["event-off", parent, `/event/${evOff}`],
  ["event-guest", guest, `/event/${evNext}`],
  ["certificate", parent, `/event/certificate/${entry}`],
  ["host-events", host, "/host/events"],
  ["host-event", host, `/host/events/${evNext}`],
  ["host-event-new", host, `/host/events/new?p=${biz}`],
  ["host-event-results", host, `/host/events/${evWon}/results`],
  ["host-clubhouse", host, "/host/events/clubhouse"],
  ["host-levels", host, `/host/batches/${batch}/levels`],
  ["host-families", host, "/host/families"],
  ["host-offers", host, "/host/campaigns"],
  ["host-ratings", host, "/host/ratings"],
  ["host-agreement", host, "/host/agreement"],
  ["rate", parent, `/activities/rate/${code}`],
  ["progress", parent, `/activities/progress/${enr}`],
  ["profile-consents", parent, "/profile/consents"],
  ["profile-data", parent, "/profile/data"],
  ["profile-delete", parent, "/profile/delete"],
  ["profile-ratings", parent, "/profile/ratings"],
  ["report", parent, `/report/${code}`],
  ["not-here", parent, "/nothing-here"],
  ["not-here-page", guest, "/p/zzzzzz/gone"],
  ["lang-sheet", parent, "/", { click: '[data-testid="lang-button"]' }],
  ...(adminOk
    ? [
        ["admin", admin, "/admin"],
        ["admin-flats", admin, "/admin/flats"],
        ["admin-pages", admin, "/admin/pages"],
        ["admin-photos", admin, "/admin/photos"],
        ["admin-drafts", admin, "/admin/drafts"],
        ["admin-drafts-new", admin, "/admin/drafts/new"],
        ["admin-grievances", admin, "/admin/grievances"],
        ["admin-requests", admin, "/admin/requests"],
        ["admin-audit", admin, "/admin/audit"],
        ["admin-import", admin, "/admin/import"],
      ]
    : []),
];
  const people = { halfway, unticked, host, parent, waiter, foodHost, svcHost, madeHost, admin };
  const keyOf = (p) => (p ? Object.keys(people).find((k) => people[k] === p) : null);
  const states = {};
  for (const [k, p] of Object.entries(people)) states[k] = await p.ctx.storageState();
  const skip = NORMAL ? /^(attendance-(slot|slot-tell|chosen)|message-chosen|waitlist|pause)/ : /^$/;
  return { code, batch, enr, biz, states, screens: list.filter(([slug]) => !skip.test(slug)).map(([slug, who, path, opts]) => [slug, opts?.as ?? keyOf(who), path, opts ?? {}]) };
}
const state = saved ?? (await seedAndList());
if (arg("save")) writeFileSync(arg("save"), JSON.stringify(state));
const { code, batch, enr, biz } = state;
const SCREENS = state.screens.filter(([slug]) => !only.length || only.includes(slug));


const ENVS = (envsArg.length ? envsArg : ["en-320", "hi-big-320"]).map((name) => {
  const m = name.match(/^(en|hi)(-big)?-(\d+)$/);
  if (!m) throw new Error(`bad env: ${name}`);
  return { name, locale: m[1], text: m[2] ? "large" : null, width: Number(m[3]) };
});

async function checks(page) {
  return page.evaluate(() => {
    const vw = window.innerWidth;
    const vis = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none" && Number(s.opacity) > 0; };
    const label = (el) => (el.getAttribute("data-testid") || el.getAttribute("aria-label") || el.textContent || el.getAttribute("name") || el.tagName).trim().replace(/\s+/g, " ").slice(0, 50);
    const res = { overflow: null, wide: [], small: [], tiny: [], text: [], transitions: [] };
    if (document.documentElement.scrollWidth > vw + 1) res.overflow = document.documentElement.scrollWidth;
    for (const el of document.querySelectorAll("body *")) {
      if (!vis(el)) continue;
      const r = el.getBoundingClientRect();
      if (r.right > vw + 1 && !el.closest("[data-sonner-toaster]")) {
        let p = el.parentElement, clipped = false;
        while (p) { const o = getComputedStyle(p).overflowX; if (o === "hidden" || o === "auto" || o === "scroll" || o === "clip") { clipped = true; break; } p = p.parentElement; }
        if (!clipped) res.wide.push(`${el.tagName.toLowerCase()} "${label(el)}" right=${Math.round(r.right)}`);
      }
      const s = getComputedStyle(el);
      if (s.transitionDuration.split(",").some((d) => parseFloat(d) > 0)) {
        const props = s.transitionProperty.split(",").map((x) => x.trim()).filter((x) => !["transform", "opacity", "translate", "scale", "rotate", "none"].includes(x));
        if (props.length) res.transitions.push(`${el.tagName.toLowerCase()}.${String(el.className).split(" ").slice(0, 3).join(".")} → ${props.join(",")}`);
      }
      const direct = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
      if (direct && parseFloat(s.fontSize) < 14) res.text.push(`${parseFloat(s.fontSize)}px "${label(el)}"`);
    }
    for (const el of document.querySelectorAll('a[href], button, select, input:not([type=hidden]), textarea, [role=button], [role=radio], [role=tab], [role=switch], [role=checkbox], summary')) {
      if (!vis(el) || el.closest("[aria-hidden=true]")) continue;
      let r = el.getBoundingClientRect();
      // V2b: any input inside its label (tiffin day chips) is tapped through the whole label, so measure that.
      if (el.tagName === "INPUT" && el.closest("label")) r = el.closest("label").getBoundingClientRect();
      if (r.width < 2 && r.height < 2) continue;
      const inline = el.tagName === "A" && getComputedStyle(el).display === "inline" && el.parentElement && ["P", "LI", "SPAN"].includes(el.parentElement.tagName);
      if (r.width < 44 || r.height < 44) (inline ? res.tiny : res.small).push(`${el.tagName.toLowerCase()} "${label(el)}" ${Math.round(r.width)}×${Math.round(r.height)}`);
    }
    for (const k of ["wide", "small", "tiny", "text", "transitions"]) res[k] = [...new Set(res[k])].slice(0, 25);
    return res;
  });
}

mkdirSync(out, { recursive: true });
const report = {};
for (const env of ENVS) {
  if (!flat) mkdirSync(`${out}/${env.name}`, { recursive: true });
  const queue = [...SCREENS];
  const shoot = async ([slug, who, path, opts]) => {
    const phone = env.width < 1024;
    const height = env.width <= 320 ? 640 : phone ? 844 : 900;
    const ctx = await browser.newContext({ hasTouch: phone, isMobile: phone, viewport: { width: env.width, height }, storageState: who ? state.states[who] : undefined });
    const cookies = [{ name: "aangan_text", value: env.text ?? "normal", url: base }];
    if (!opts?.firstVisit) cookies.push({ name: "NEXT_LOCALE", value: env.locale, url: base }); // firstVisit: no language chosen yet
    if (opts?.cookie) cookies.push({ name: opts.cookie[0], value: opts.cookie[1], url: base });
    await ctx.addCookies(cookies);
    const page = await ctx.newPage();
    const r = { path };
    try {
      const resp = await page.goto(base + path, { waitUntil: "networkidle", timeout: 30_000 });
      r.status = resp?.status();
      r.landed = new URL(page.url()).pathname;
      if (opts?.click) {
        await page.locator(opts.click).first().click();
        await page.waitForTimeout(800);
        // V2b: bring a part of the opened screen into view before the shot (e.g. the tiffin day boxes).
        if (opts.show) await page.locator(opts.show).first().evaluate((el) => el.scrollIntoView({ block: "center" }));
      }
      await page.waitForTimeout(400);
      r.checks = await checks(page);
      const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).exclude("[data-sonner-toaster]").analyze();
      r.axe = axe.violations.map((v) => `${v.id} (${v.impact}) ×${v.nodes.length}: ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`);
      // Seeded numbers are random and could be someone's real one: never in a picture that gets committed.
      await page.evaluate(() => {
        const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        const nodes = [];
        while (w.nextNode()) nodes.push(w.currentNode);
        for (const el of new Set(nodes.map((n) => n.parentElement))) {
          if (!/[6-9]\d{4} ?\d{5}/.test(el.textContent ?? "") || el.children.length) continue;
          el.textContent = el.textContent.replace(/[6-9]\d{4} ?\d{5}/g, "XXXXX XXXXX");
        }
      });
      await page.screenshot({ path: flat ? `${out}/${slug}-${env.name}.png` : `${out}/${env.name}/${slug}.png`, fullPage: !opts?.click && !firstScreen });
    } catch (e) {
      r.error = String(e).slice(0, 300);
    }
    report[`${env.name}/${slug}`] = r;
    await ctx.close();
    process.stdout.write(".");
  };
  await Promise.all(Array.from({ length: workers }, async () => { for (let s = queue.shift(); s; s = queue.shift()) await shoot(s); }));
}
writeFileSync(`${out}/report.json`, JSON.stringify({ code, batch, enr, biz, report }, null, 2));
console.log(`\nscreens: ${SCREENS.length} × ${ENVS.length}; report: ${out}/report.json`);
await browser.close();
