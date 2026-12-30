// R4b part 2 · Can a tap get lost while the app reads a screen again (router.refresh)? Not a test and not in CI: a probe
// to run by hand. It taps WITHOUT waiting, many times, at shifted moments around the instant the new screen arrives, and
// says of each tap: did the finger go down on the button, did a click arrive at it, did the screen answer.
//
//   node scripts/probes/lost-tap.mjs <base> [--engine webkit|chromium] [--screens flat,students,mark,way,note,next] [--taps 300] [--seconds 55]
//        [--by mouse|click|touch] [--hold 0,40,90] [--fault none|jump|swap] [--photos] [--busy]
//
// LOCAL build + local Supabase only (fake SMS code). WebKit: run it inside the Playwright image (docs/STATE.md).
// --fault proves that the probe can see a lost tap: "jump" pushes the button away between finger down and up, "swap"
// puts a twin in its place. Both must show up as lost. --photos: on the flat screen, real picked photos arrive.
import { execFileSync } from "node:child_process";
import * as pw from "@playwright/test";

const args = process.argv.slice(2);
const base = args.find((a) => /^https?:/.test(a)) ?? "http://localhost:3100";
const opt = (n, d) => (args.includes(`--${n}`) ? args[args.indexOf(`--${n}`) + 1] : d);
const ENGINE = opt("engine", "webkit");
const SCREENS = opt("screens", "flat,students,mark").split(",");
const TAPS = Number(opt("taps", "300"));
/** For each screen: stops there, whatever the count is. */
const SECONDS = Number(opt("seconds", "55"));
const BY = opt("by", "mouse");
const HOLD = opt("hold", "0,40,90").split(",").map(Number);
const FAULT = opt("fault", "none");
const PHOTOS = args.includes("--photos");
const PHONE = ENGINE === "webkit" ? "iPhone 13" : "Pixel 5";

const DB = process.env.LOCAL_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const sql = (q) => execFileSync("psql", [DB, "-X", "-q", "-t", "-A", "-v", "ON_ERROR_STOP=1", "-c", q], { encoding: "utf8" }).trim();
const sleep = (ms) => new Promise((go) => setTimeout(go, ms));

const browser = await pw[ENGINE].launch();
async function signIn(first) {
  const mobile = `98${String(Math.floor(Math.random() * 1e8)).padStart(8, "0")}`;
  const ctx = await browser.newContext({ ...pw.devices[PHONE], serviceWorkers: "block" });
  await ctx.addCookies([{ name: "NEXT_LOCALE", value: "en", url: base }]);
  const p = await ctx.newPage();
  await p.goto(`${base}/signin`);
  await p.getByLabel("Mobile number").fill(mobile);
  await p.getByRole("button", { name: "Send code by SMS" }).click();
  await p.getByText("We sent a code to").waitFor();
  await p.getByLabel("Enter the 6-digit code").fill("123456");
  await p.waitForURL("**/signin/name");
  await p.getByLabel("First name").fill(first);
  await p.getByLabel("Last name").fill("Probe");
  await p.getByLabel("I am 18 or older").check({ force: true });
  await p.getByLabel("I accept the Terms of Use and Privacy Notice").check({ force: true });
  await p.getByRole("button", { name: "Agree and continue" }).click();
  await p.waitForURL((u) => !u.pathname.startsWith("/signin"));
  const id = sql(`select id from public.profile where phone = '91${mobile}'`);
  sql(`update public.profile set roles = '{resident,host}', last_mode = 'host', tower_id = (select id from public.tower where code = 'B2') where id = '${id}'`);
  return { page: p, id };
}
const { page, id: host } = await signIn("Priya");

// ---------- the three screens: where to tap, and how the screen shows that it heard the tap ----------
const SCREEN = {
  async flat() {
    const draft = sql(`insert into public.business (owner_id, type, category, name, location_kind, tower_id, audience) values ('${host}', 'class', 'dance', 'Probe Draft', 'tower', (select id from public.tower where code = 'B2'), '{5-7}') returning id`).split("\n")[0];
    return {
      draft,
      url: "/onboarding/setup?s=flat&r=f",
      target: (n) => page.getByRole("radiogroup", { name: "What is it?" }).or(page.locator("form fieldset").last()).locator("button").nth(n % 2),
      heard: (el) => el.getAttribute("aria-pressed").then((v) => v === "true"),
      ready: () => page.locator("form fieldset").last().locator("button").first(),
    };
  },
  async students() {
    await classPage();
    return { url: "/host/students", target: (n) => page.getByTestId("batch-chip").nth(1 + (n % 2)), heard: (el) => el.getAttribute("aria-current").then((v) => v === "true"), ready: () => page.getByTestId("batch-chip").nth(2) };
  },
  async mark() {
    const batch = await classPage();
    const today = sql("select (now() at time zone 'Asia/Kolkata')::date");
    return {
      url: `/host/attendance/${batch}/${today}`,
      target: (n) => page.getByTestId("att-row").nth(n % 7).locator("button").first(),
      // A mark changes with every tap: what it was before stands in `was`.
      heard: async (el, was) => (await state(el)) !== was,
      state: (el) => state(el),
      ready: () => page.getByTestId("att-row").first().locator("button").first(),
    };
  },
};
const state = (el) => el.evaluate((b) => b.closest("[data-testid=att-row]")?.getAttribute("data-status") ?? null);
let made = null;
async function classPage() {
  if (made) return made;
  const biz = sql(`insert into public.business (owner_id, type, category, name, location_kind, tower_id, audience, bio, host_states_at, status, published_at)
    values ('${host}', 'class', 'dance', 'Probe Kathak', 'tower', (select id from public.tower where code = 'B2'), '{5-7}', 'Kathak for children, every week.', now(), 'live', now()) returning id`).split("\n")[0];
  for (const n of ["Juniors", "Seniors"]) {
    const b = sql(`insert into public.batch (business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle) values ('${biz}', '${n}', '{1,2,3,4,5,6,7}', '06:00', '23:00', '5-7', 20, 1500, 'monthly') returning id`).split("\n")[0];
    made ??= b;
    sql(`with s as (insert into public.student (business_id, parent_phone, parent_name, child_first_name, age_band, consent_state)
      select '${biz}', '97' || lpad((random() * 99999999)::int::text, 8, '0'), 'Asha', '${n[0]}kid' || g, '5-7', 'host_only' from generate_series(1, 12) g returning id)
      insert into public.enrollment (batch_id, student_id, joined_on) select '${b}', s.id, current_date - 40 from s`);
  }
  return made;
}

// ---------- in the page: every step of every tap is written down ----------
await page.addInitScript(() => {
  window.__log = [];
  for (const type of ["touchstart", "pointerdown", "mousedown", "pointerup", "mouseup", "click", "pointercancel"])
    window.addEventListener(type, (e) => {
      const b = e.target instanceof Element ? e.target.closest("button,a") : null;
      window.__log.push({ type, t: Math.round(performance.now() * 10) / 10, on: b ? (b.getAttribute("data-testid") ?? "") + "|" + (b.textContent ?? "").trim().slice(0, 24) : (e.target?.nodeName ?? "?"), stopped: e.defaultPrevented });
    }, true);
  // The instant a re-read screen has fully arrived (its answer's last byte), and the changes it makes to the screen.
  const real = window.fetch;
  window.fetch = async (...a) => {
    const r = await real(...a);
    const rsc = r.headers.get("content-type")?.includes("text/x-component");
    if (rsc) void r.clone().text().then(() => window.__log.push({ type: "read", t: Math.round(performance.now() * 10) / 10 }), () => {});
    return r;
  };
  new MutationObserver((m) => window.__log.push({ type: "changed", t: Math.round(performance.now() * 10) / 10, n: m.length, on: [...new Set(m.map((x) => `${x.type}:${x.target.nodeName}`))].slice(0, 4).join(",") })).observe(document, { subtree: true, childList: true, characterData: true, attributes: true });
});

/** Two pictures in the phone's own store, as if they had just been picked for this draft. */
const pick = (draft, k) =>
  page.evaluate(async ([draft, k]) => {
    const c = Object.assign(document.createElement("canvas"), { width: 1200, height: 900 });
    const g = c.getContext("2d");
    g.fillStyle = `hsl(${(k * 47) % 360} 40% 70%)`;
    g.fillRect(0, 0, 1200, 900);
    g.fillText(String(Math.random()), 40, 40);
    const jpeg = await (await new Promise((ok) => c.toBlob(ok, "image/jpeg", 0.8))).arrayBuffer();
    const hash = [...new Uint8Array(await crypto.subtle.digest("SHA-256", jpeg))].map((x) => x.toString(16).padStart(2, "0")).join("");
    const db = await new Promise((ok, no) => {
      const r = indexedDB.open("aangan-photos", 1);
      r.onupgradeneeded = () => r.result.createObjectStore("photos", { keyPath: "id" });
      r.onsuccess = () => ok(r.result);
      r.onerror = () => no(r.error);
    });
    await new Promise((ok, no) => {
      const tx = db.transaction("photos", "readwrite");
      tx.objectStore("photos").put({ id: crypto.randomUUID(), draft, hash, large: jpeg, small: jpeg, width: 1200, height: 900, at: Date.now() });
      tx.oncomplete = ok;
      tx.onerror = no;
    });
    db.close();
    localStorage.setItem("aangan.keptPhotos.v1", "1");
  }, [draft, k]);

let bad = 0;
/**
 * "way": the flat screen as the test that fell went through it (28 Dec 2026): the number, the paper, its file, Next, one
 * right after the other, while the picked photos arrive. Each tap is checked on its own.
 */
async function way() {
  const s = await SCREEN.flat();
  await page.goto(`${base}/host`);
  let n = 0;
  const lost = [];
  const t0 = Date.now();
  while (Date.now() - t0 < SECONDS * 1000 && n < TAPS) {
    sql(`delete from public.business_photo where business_id = '${s.draft}'; delete from public.verification_request where profile_id = '${host}'`);
    await pick(s.draft, n);
    await pick(s.draft, n + 1000);
    await page.goto(base + s.url);
    await s.ready().waitFor();
    await page.waitForFunction(() => Object.keys(document.querySelector("form") ?? {}).some((k) => k.startsWith("__reactProps")));
    n++;
    const paper = Buffer.from(await page.evaluate(() => { const c = Object.assign(document.createElement("canvas"), { width: 600, height: 400 }); c.getContext("2d").fillText(String(Math.random()), 9, 9); return c.toDataURL("image/jpeg").split(",")[1]; }), "base64");
    await page.evaluate(() => { window.__log.length = 0; window.__note = 0; new MutationObserver(() => { const on = !!document.querySelector("[data-testid=photos-sending]"); if (window.__had && !on) window.__log.push({ type: "NOTE GONE", t: Math.round(performance.now() * 10) / 10 }); window.__had = on; }).observe(document, { subtree: true, childList: true }); });
    // Shifted: the photos need about half a second, the four steps about as long.
    await sleep(Math.random() * Number(opt("spread", "500")));
    await page.locator("input[name=flat]").fill("1507");
    const chip = page.locator("form fieldset").last().locator("button").first();
    await chip.click();
    const heard = async (f, ms = 600) => { for (let i = 0; i < ms / 10; i++) { if (await f()) return true; await sleep(10); } return false; };
    const at = async (what) => lost.push({ n, what, log: (await page.evaluate(() => window.__log.slice())).map((l) => `${l.t} ${l.type}${l.on ? ` ${l.on}` : ""}`), url: page.url(), pressed: await chip.getAttribute("aria-pressed").catch(() => "?"), flat: await page.locator("input[name=flat]").inputValue().catch(() => "?"), label: await page.getByTestId("setup-next").innerText().catch(() => "?") });
    // --busy: the phone is drawing something else at that moment (a slow phone, or a full machine). "Later" goes away
    // once the paper is there, so the button at the bottom edge moves; late, when the phone is busy.
    if (args.includes("--busy")) await page.evaluate(() => { const i = document.querySelector('form input[type="file"]'); i.addEventListener("change", () => { for (const w of [0, 20, 40, 60, 80, 100]) setTimeout(() => { const t = performance.now(); while (performance.now() - t < 18); }, w); }, { capture: true, once: true }); });
    await page.locator('form input[type="file"]').first().setInputFiles({ name: "paper.jpg", mimeType: "image/jpeg", buffer: paper });
    await page.getByTestId("setup-next").click();
    if (!(await heard(async () => !page.url().includes("s=flat") || (await page.getByTestId("setup-next").innerText().catch(() => "")) !== "Next", 1200))) await at((await chip.getAttribute("aria-pressed").catch(() => "?")) === "true" ? "Next" : "paper");
    await page.waitForURL((u) => !u.search.includes("s=flat"), { timeout: 6000 }).catch(() => {});
  }
  bad += lost.length;
  console.log(`way       ${ENGINE}: ${n} times through the flat screen, LOST ${lost.length}`);
  for (const l of lost.slice(0, Number(opt("show", "3")))) console.log(`  time ${l.n}: ${l.what}; paper chosen ${l.pressed}, flat "${l.flat}", button "${l.label}"\n    ${l.log.slice(0, 400).join("\n    ")}`);
}
if (SCREENS.includes("way")) await way();
/**
 * "note": the finger is already down on the flat screen when "Sending photo 2 of 2…" goes away, and lifts 30 ms later.
 * What stood below the line has moved by then: does the tap still count?
 */
async function note() {
  const s = await SCREEN.flat();
  await page.goto(`${base}/host`);
  const t0 = Date.now();
  const seen = { made: 0, lost: 0, moved: [] };
  // A photo takes a moment on a phone; here it would be gone before the finger is down.
  await page.route("**/storage/v1/**", async (r) => { await sleep(500); await r.continue(); });
  for (let n = 0; n < TAPS && Date.now() - t0 < SECONDS * 1000; n++) {
    sql(`delete from public.business_photo where business_id = '${s.draft}'`);
    await pick(s.draft, n);
    await page.goto(base + s.url);
    await page.waitForFunction(() => Object.keys(document.querySelector("form") ?? {}).some((k) => k.startsWith("__reactProps")));
    await page.evaluate(() => { HTMLInputElement.prototype.click = () => {}; });
    if (!(await page.getByTestId("photos-sending").waitFor({ timeout: 4000 }).then(() => true, () => false))) continue;
    // Two papers' names; the button at the bottom edge never moves.
    const el = page.locator("form fieldset").last().locator("button").nth(n % 2);
    // Clear of the bar at the bottom edge: once near the top of the glass, once in the middle.
    await el.evaluate((b, up) => scrollTo(0, scrollY + b.getBoundingClientRect().y - (up ? 180 : 320)), n % 4 < 2);
    const box = await el.boundingBox();
    if (!(await el.evaluate((b) => { const r = b.getBoundingClientRect(); return b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); }))) continue;
    if (!box || !(await page.getByTestId("photos-sending").count())) continue;
    await page.evaluate(() => void (window.__log.length = 0));
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.waitForFunction(() => !document.querySelector("[data-testid=photos-sending]"), null, { polling: "raf", timeout: 8000 });
    await sleep(30);
    const after = await el.boundingBox();
    await page.mouse.up();
    await sleep(150);
    const on = await el.evaluate((b) => b.getAttribute("aria-pressed") === "true" || b.getAttribute("aria-checked") === "true");
    seen.made++;
    seen.moved.push(Math.round(after.y - box.y));
    if (!on) {
      seen.lost++;
      if (seen.lost <= Number(opt("show", "1"))) console.log((await page.evaluate(() => window.__log.slice(-40))).map((l) => `    ${l.t} ${l.type}${l.on ? ` ${l.on}` : ""}`).join("\n"), await el.evaluate((b) => b.outerHTML.slice(0, 300)));
    }
  }
  bad += seen.lost;
  console.log(`note      ${ENGINE}: ${seen.made} taps held while the line about the photos went away, LOST ${seen.lost} · the buttons moved by ${[...new Set(seen.moved)].join(", ")} px`);
}
if (SCREENS.includes("note")) await note();
/**
 * "next" (R5a): the finger is already down on "Next" when "Later" goes away beside it (the last missing thing has just
 * arrived), and lifts 30 ms later. Old place = where "Next" stood while "Later" was there; new place = where it stands
 * once "Later" is gone, touched only then. `moved` says by how much the button jumped.
 */
async function next() {
  const s = await SCREEN.flat();
  await page.goto(`${base}/host`);
  for (const place of opt("places", "old,new").split(",")) {
    const t0 = Date.now();
    const seen = { made: 0, lost: 0, moved: [], hit: {} };
    for (let n = 0; n < TAPS && Date.now() - t0 < SECONDS * 1000; n++) {
      sql(`delete from public.verification_request where profile_id = '${host}'`);
      await page.goto(base + s.url);
      await s.ready().waitFor();
      await page.waitForFunction(() => Object.keys(document.querySelector("form") ?? {}).some((k) => k.startsWith("__reactProps")));
      await page.evaluate(() => { HTMLInputElement.prototype.click = () => {}; });
      await page.locator("input[name=flat]").fill("1507");
      await page.locator("form fieldset").last().locator("button").first().click();
      const el = page.getByTestId("setup-next");
      const later = page.getByTestId("setup-later");
      await later.waitFor();
      await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running"));
      const before = await el.boundingBox();
      const paper = Buffer.from(await page.evaluate(() => { const c = Object.assign(document.createElement("canvas"), { width: 600, height: 400 }); c.getContext("2d").fillText(String(Math.random()), 9, 9); return c.toDataURL("image/jpeg").split(",")[1]; }), "base64");
      const arrive = () => page.locator('form input[type="file"]').first().setInputFiles({ name: "paper.jpg", mimeType: "image/jpeg", buffer: paper });
      const gone = () => later.waitFor({ state: "hidden" });
      await page.evaluate(() => void (window.__log.length = 0));
      if (place === "old") {
        await page.mouse.move(before.x + before.width / 2, before.y + before.height / 2);
        await page.mouse.down();
        await arrive();
        await gone();
        await sleep(30);
      } else {
        await arrive();
        await gone();
        const now = await el.boundingBox();
        await page.mouse.move(now.x + now.width / 2, now.y + now.height / 2);
        await page.mouse.down();
        await sleep(30);
      }
      const after = await el.boundingBox();
      await page.mouse.up();
      // Heard: "Next" sends the paper, so its words change ("Preparing…", "Sending…") or the next screen comes.
      let ok = false;
      for (let i = 0; i < 80 && !ok; i++) {
        ok = !page.url().includes("s=flat") || (await el.getAttribute("aria-busy").catch(() => null)) === "true" || (await el.innerText().catch(() => "")) !== "Next";
        if (!ok) await sleep(10);
      }
      const click = (await page.evaluate(() => window.__log.filter((l) => l.type === "click")))[0]?.on ?? (page.url().includes("s=flat") ? "no click" : "next screen");
      seen.made++;
      seen.moved.push(Math.round(after.y - before.y));
      seen.hit[click] = (seen.hit[click] ?? 0) + 1;
      if (!ok) seen.lost++;
      if (ok) await page.waitForURL((u) => !u.search.includes("s=flat"), { timeout: 8000 }).catch(() => {});
    }
    bad += seen.lost;
    console.log(`next      ${ENGINE}, ${place} place: ${seen.made} taps while "Later" went away, LOST ${seen.lost} · "Next" moved by ${[...new Set(seen.moved)].join(", ")} px · the click landed on ${JSON.stringify(seen.hit)}`);
  }
}
if (SCREENS.includes("next")) await next();
for (const name of SCREENS.filter((x) => !["way", "note", "next"].includes(x))) {
  const s = await SCREEN[name]();
  await page.goto(base + s.url);
  await s.ready().waitFor();
  await page.waitForLoadState("networkidle");
  await sleep(500);
  // The line with Undo lies over the lower names for 5 seconds. This probe is about the reading, not about that line.
  await page.addStyleTag({ content: "[data-sonner-toaster] { display: none !important }" });
  // A paper's name also opens the phone's file picker: not here.
  await page.evaluate(() => { HTMLInputElement.prototype.click = () => {}; });
  // How long does reading the screen again take here?
  const took = [];
  for (let i = 0; i < 5; i++) took.push(await page.evaluate(async () => { const t = performance.now(); const n = window.__log.filter((l) => l.type === "read").length; window.next.router.refresh(); while (window.__log.filter((l) => l.type === "read").length === n) await new Promise((r) => setTimeout(r, 1)); return performance.now() - t; }));
  const usual = took.sort((a, b) => a - b)[2];
  const lost = [];
  let during = 0;
  let covered = 0;
  const t0 = Date.now();
  let done = 0;
  for (let n = 0; n < TAPS && Date.now() - t0 < SECONDS * 1000; n++) {
    if (PHOTOS && name === "flat") {
      sql(`delete from public.business_photo where business_id = '${s.draft}'`);
      await pick(s.draft, n);
      await page.goto(base + s.url);
      await page.getByTestId("photos-sending").waitFor({ timeout: 5000 }).catch(() => {});
      await page.evaluate(() => { HTMLInputElement.prototype.click = () => {}; });
    }
    const el = s.target(n);
    // In the middle of the screen, clear of the bars: the finger must land on it, or the count says nothing.
    await el.evaluate((b) => b.scrollIntoView({ block: "center" }));
    const box = await el.boundingBox();
    // Something else lies there (the line with Undo over the last names): that tap would say nothing about this button.
    if (!(await el.evaluate((b) => { const r = b.getBoundingClientRect(); return b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); }))) {
      covered++;
      await sleep(100);
      continue;
    }
    done++;
    const was = await s.state?.(el);
    await page.evaluate(() => void (window.__log.length = 0));
    const hold = HOLD[n % HOLD.length];
    if (PHOTOS && name === "flat") {
      // Tap as soon as the note goes, or a little before or after.
      await page.waitForFunction(() => !document.querySelector("[data-testid=photos-sending]"), null, { polling: "raf", timeout: 8000 }).catch(() => {});
      await sleep(Math.random() * 40);
    } else {
      await page.evaluate(() => window.next.router.refresh());
      // From 30 ms before the answer is there to 30 ms after it, with the finger down or not yet.
      await sleep(Math.max(0, usual - 30 - hold * Math.random() + Math.random() * 60));
    }
    if (BY === "click") await el.click();
    else if (BY === "touch") await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
    else {
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      if (FAULT === "jump") await page.evaluate(() => document.querySelector("main").insertAdjacentHTML("afterbegin", '<div class="probe" style="height:90px"></div>'));
      if (FAULT === "swap") await el.evaluate((b) => { const twin = b.cloneNode(true); b.replaceWith(twin); setTimeout(() => twin.replaceWith(b), 60); });
      if (hold) await sleep(hold);
      await page.mouse.up();
    }
    let ok = false;
    for (let i = 0; i < 40 && !ok; i++) {
      ok = await s.heard(el, was);
      if (!ok) await sleep(10);
    }
    const log = await page.evaluate(() => window.__log.slice());
    const down = log.find((l) => l.type === "mousedown" || l.type === "touchstart");
    const click = log.find((l) => l.type === "click");
    const reads = log.filter((l) => l.type === "read");
    if (down && reads.some((r) => r.t >= down.t - 30 && r.t <= (click?.t ?? down.t + hold) + 30)) during++;
    if (!ok) lost.push({ n, hold, click: click?.on ?? "no click", log: log.map((l) => `${l.t} ${l.type}${l.on ? ` ${l.on}` : ""}`) });
    if (FAULT === "jump") await page.evaluate(() => document.querySelectorAll(".probe").forEach((x) => x.remove()));
    // The reading must be over before the next one, or two of them fold into one.
    await page.waitForFunction(() => window.__log.some((l) => l.type === "read"), null, { timeout: 3000 }).catch(() => {});
    await sleep(20);
  }
  bad += lost.length;
  console.log(`${name.padEnd(9)} ${ENGINE} by ${BY}, fault ${FAULT}: ${done} taps${covered ? ` (${covered} covered by something else, not made)` : ""}, ${during} within 30 ms of the new screen, LOST ${lost.length} · one reading ${usual.toFixed(0)} ms · ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  for (const l of lost.slice(0, Number(opt("show", "3")))) console.log(`  tap ${l.n}, held ${l.hold} ms, click on: ${l.click}\n    ${l.log.slice(0, 24).join("\n    ")}`);
}
await browser.close();
process.exitCode = bad && FAULT === "none" ? 1 : 0;
