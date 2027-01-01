import type { Page } from "@playwright/test";
import en from "../../messages/en.json";
import { fastSignIn } from "./fast-signin";
import { expect, test } from "./fixtures";
import { hasLocalSupabase, nameAndConsent, randomMobile, returning, settled, signInWithMobile, untilLive } from "./helpers";
import { hostOf } from "./journey-helpers";
import { digits, expectNothingPrivate, q, recordResponses, sql, tag } from "./phone-helpers";
import { newBatch, newPage, newStudent } from "./r2b-seed";

/**
 * F2 · the front door (docs/plans/fable/PLAN.md, DECISIONS.md): the painted sign on the page behind a link, on My page
 * and in the share picture; changing the page's name (A22); a guest's "Order on WhatsApp" (A21).
 * The poster's own checks stand in poster.spec.ts.
 */
test.skip(!hasLocalSupabase, "needs a local Supabase");

const codeOf = (biz: string) => sql(`select page_code from public.business where id = '${biz}'`);
/** How often this person was handed a host's WhatsApp number today (public.page_contact counts each time). */
const asked = (id: string) => sql(`select coalesce(sum(hits), 0) from private.rate_hit where bucket = 'page_contact' and key_hash = md5('${id}')`);
const renames = (biz: string) => sql(`select count(*) from public.audit_log where action = 'page.renamed' and target = 'business:${biz}'`);
/** A statement as that signed-in person, under the row rules (not as the database's owner). */
const asUser = (id: string, query: string) =>
  sql(`begin; select set_config('request.jwt.claims', json_build_object('sub', '${id}', 'role', 'authenticated')::text, true); set local role authenticated; ${query}; commit;`)
    .split("\n")
    .pop()!
    .trim();
/** Every address the page asked for that would leave for WhatsApp. */
function watchWhatsApp(page: Page): string[] {
  const out: string[] = [];
  page.on("request", (r) => {
    if (/(^|\.)wa\.me$|whatsapp/i.test(new URL(r.url()).hostname)) out.push(r.url());
  });
  return out;
}

test("F2-1 · a guest taps Order on WhatsApp: sign-in says why, she comes back to the open order, and nothing is sent by itself", { tag: "@critical" }, async ({ browser, baseURL }) => {
  test.setTimeout(120_000);
  const RUN = tag();
  const h = await hostOf(browser, baseURL!, "Meera", "Iyer");
  const kitchen = newPage(h.id, "food", "home_food", `Kitchen ${RUN}`);
  sql(`insert into public.menu_item (business_id, name, price_paise, is_on, veg_mark, allergens) values ('${kitchen}', 'Rajma rice', 14000, true, 'veg', '{none}')`);
  const code = codeOf(kitchen);
  const neha = await fastSignIn(browser, baseURL!, "Neha", "Gupta");
  await Promise.all([neha.context.close(), h.context.close()]);

  // 1. Somebody who has an account, signed out on this phone.
  const guest = await browser.newContext();
  await returning(guest, baseURL!);
  const g = await guest.newPage();
  const left = watchWhatsApp(g);
  await g.goto(`/p/${code}`);
  const button = g.getByTestId("signin-to-order");
  await expect(button).toHaveText(en.food.pubOrder);
  expect(await button.getAttribute("href"), "no number and no WhatsApp address before sign-in").toBe(`/signin?next=${encodeURIComponent(`/p/${code}/kitchen-${RUN}?order=1`)}`);
  expect(await g.content()).not.toContain(digits(h.mobile));
  await button.click();
  await g.waitForURL("**/signin**");
  await expect(g.getByTestId("signin-for")).toContainText(`${en.signin.orderAt} Kitchen ${RUN}`);
  await expect(g.getByTestId("signin-why")).toHaveText(en.signin.orderWhy);
  await signInWithMobile(g, neha.mobile);
  // Back on the page, the order open, the address clean again.
  await expect(g.getByTestId("food-sheet")).toBeVisible({ timeout: 20_000 });
  await expect(g).toHaveURL(new RegExp(`/p/${code}/kitchen-${RUN}$`));
  await expect(g.getByTestId("food-sheet-item")).toHaveCount(1);
  await expect(g.getByTestId("food-sheet-item")).toContainText("Rajma rice");
  await settled(g);
  // Nothing was chosen for her and nothing went out: no number handed over, no WhatsApp address asked for.
  expect(asked(neha.id)).toBe("0");
  expect(left).toEqual([]);
  expect(await g.content()).not.toContain(digits(h.mobile));
  // Open once: a reload shows the page, not the sheet.
  await g.reload();
  await untilLive(g.getByTestId("food-order"));
  await expect(g.getByTestId("food-sheet")).toHaveCount(0);
  await guest.close();

  // 2. A first visit: name and the two ticks stand on the way, and still she lands on the open request.
  const made = newPage(h.id, "made", "art_decor", `Diyas ${RUN}`);
  sql(`insert into public.catalog_item (business_id, kind, name, price_paise, unit, stock) values ('${made}', 'made', 'Diya lamp', 25000, 'piece', 2)`);
  const madeCode = codeOf(made);
  const fresh = await browser.newContext();
  await returning(fresh, baseURL!);
  const f = await fresh.newPage();
  const gone = watchWhatsApp(f);
  await f.goto(`/p/${madeCode}`);
  await f.getByTestId("signin-to-request").click();
  await f.waitForURL("**/signin**");
  await expect(f.getByTestId("signin-why")).toHaveText(en.signin.orderWhy);
  const mobile = randomMobile();
  await signInWithMobile(f, mobile);
  await nameAndConsent(f, "Asha", "K");
  await expect(f.getByTestId("req-sheet")).toBeVisible({ timeout: 20_000 });
  await expect(f).toHaveURL(new RegExp(`/p/${madeCode}/diyas-${RUN}$`));
  await settled(f);
  const id = sql(`select id from auth.users where phone = '91${mobile}'`);
  expect(id).toMatch(/^[0-9a-f-]{36}$/);
  expect(asked(id)).toBe("0");
  expect(gone).toEqual([]);
  await fresh.close();
});

test("F2-2 · Change the name: the sign, the link and the log follow; an old link and the printed code still open the page; the word check stays; another host's page is out of reach", { tag: "@critical" }, async ({ browser, baseURL }) => {
  test.setTimeout(120_000);
  const RUN = tag();
  const h = await hostOf(browser, baseURL!, "Meera", "Iyer");
  const other = await hostOf(browser, baseURL!, "Kavita", "Rao");
  const biz = newPage(h.id, "class", "dance", `Kathak ${RUN}`);
  const theirs = newPage(other.id, "class", "chess", `Chess ${RUN}`);
  const [code, theirCode] = [codeOf(biz), codeOf(theirs)];
  const p = h.page;

  await p.goto("/host");
  await expect(p.getByTestId("my-sign-name")).toHaveText(`Kathak ${RUN}`);
  await p.getByTestId("edit-name").click();
  await p.waitForURL("**/host/name");
  const box = p.getByTestId("name-input");
  await untilLive(box);
  await expect(box).toHaveValue(`Kathak ${RUN}`);
  // The sign paints what she types, before anything is saved.
  await box.fill(`Nritya ${RUN}`);
  await expect(p.getByTestId("name-sign-name")).toHaveText(`Nritya ${RUN}`);
  expect(sql(`select name from public.business where id = '${biz}'`)).toBe(`Kathak ${RUN}`);
  // The same word check as the other words on a live page: a flat number is refused, and nothing is saved.
  await box.fill(`Nritya at B2-102 ${RUN}`);
  await expect(p.getByTestId("name-problem")).toBeVisible();
  await expect(p.getByTestId("name-save")).toBeDisabled();
  // Past the screen's own check the database refuses the same words (its content guard), so nothing is saved either way.
  expect(asUser(h.id, `do $f$ begin update public.business set name = 'Nritya at B2-102' where id = '${biz}'; raise exception 'saved'; exception when others then if sqlerrm = 'saved' then raise; end if; end $f$; select 'refused'`)).toBe("refused");
  expect(sql(`select name from public.business where id = '${biz}'`)).toBe(`Kathak ${RUN}`);
  expect(renames(biz)).toBe("0");
  await box.fill("");
  await p.getByTestId("name-save").click();
  await expect(p.getByTestId("name-problem")).toHaveText(en.pageName.empty);
  expect(sql(`select name from public.business where id = '${biz}'`)).toBe(`Kathak ${RUN}`);

  await box.fill(`Nritya ${RUN}`);
  await p.getByTestId("name-save").click();
  await p.waitForURL((u) => u.pathname === "/host");
  await expect(p.getByTestId("my-sign-name")).toHaveText(`Nritya ${RUN}`);
  expect(sql(`select name from public.business where id = '${biz}'`)).toBe(`Nritya ${RUN}`);
  expect(codeOf(biz), "the page's code never changes").toBe(code);
  // One line in the log: who and which page, never the words.
  expect(renames(biz)).toBe("1");
  expect(sql(`select count(*) from public.audit_log where action = 'page.renamed' and target = 'business:${biz}' and actor_id = '${h.id}'`)).toBe("1");
  expect(sql(`select count(*) from public.audit_log where action = 'page.renamed' and target = 'business:${biz}' and (to_jsonb(audit_log)::text ilike '%nritya%' or to_jsonb(audit_log)::text ilike '%kathak%')`)).toBe("0");

  // A link sent last week, the printed code and the bare address all open the page under its new name.
  const guest = await browser.newContext();
  await returning(guest, baseURL!);
  const g = await guest.newPage();
  for (const old of [`/p/${code}/kathak-${RUN}`, `/p/${code}?s=qr`, `/p/${code}`, `/p/${code}/kathak-${RUN}?s=wa`]) {
    await g.goto(old);
    await expect(g, old).toHaveURL(new RegExp(`/p/${code}/nritya-${RUN}$`));
    await expect(g.getByTestId("sign-name")).toHaveText(`Nritya ${RUN}`);
  }
  await guest.close();

  // Kavita has her own page: the screen shows and changes only hers.
  const k = other.page;
  await k.goto("/host/name");
  await untilLive(k.getByTestId("name-input"));
  await expect(k.getByTestId("name-input")).toHaveValue(`Chess ${RUN}`);
  await k.getByTestId("name-input").fill(`Shatranj ${RUN}`);
  await k.getByTestId("name-save").click();
  await k.waitForURL((u) => u.pathname === "/host");
  expect(sql(`select name from public.business where id = '${theirs}'`)).toBe(`Shatranj ${RUN}`);
  expect(sql(`select name from public.business where id = '${biz}'`)).toBe(`Nritya ${RUN}`);
  expect(codeOf(theirs)).toBe(theirCode);
  // And past the screen, with her own sign-in straight at the database: Meera's row doesn't move (RLS).
  expect(asUser(other.id, `with u as (update public.business set name = ${q(`Taken ${RUN}`)} where id = '${biz}' returning 1) select count(*) from u`)).toBe("0");
  expect(sql(`select name from public.business where id = '${biz}'`)).toBe(`Nritya ${RUN}`);
  expect(renames(biz)).toBe("1");
  await Promise.all([h.context.close(), other.context.close()]);
});

test("F2-3 · the sign, the page and the share picture show a first name and a tower: never the flat, the surname, a number or a child", { tag: "@critical" }, async ({ browser, baseURL }) => {
  test.setTimeout(120_000);
  const RUN = tag();
  const h = await hostOf(browser, baseURL!, "Meera", "Iyer");
  sql(`update public.profile set flat_status = 'verified', flat_no = 'B2-1507', tower_id = (select id from public.tower where code = 'B2') where id = '${h.id}'`);
  const biz = newPage(h.id, "class", "dance", `Kathak ${RUN}`);
  const batch = newBatch(biz, `Juniors ${RUN}`);
  const child = newStudent(biz, batch, "Zoravar", { parent: "Parent Oberoi" });
  const code = codeOf(biz);
  const secrets = ["B2-1507", "Iyer", digits(h.mobile), "Zoravar", "Oberoi", child.phone];

  const guest = await browser.newContext();
  await returning(guest, baseURL!);
  const g = await guest.newPage();
  const read = recordResponses(g);
  await g.goto(`/p/${code}`);
  const sign = g.getByTestId("sign");
  await expect(sign).toBeVisible();
  await expect(g.getByTestId("sign-name")).toHaveText(`Kathak ${RUN}`);
  const words = (await sign.innerText()).replace(/\s+/g, " ");
  expect(words).toContain("Dance");
  expect(words).toContain("by Meera · Tower B2");
  for (const s of secrets) expect(words, s).not.toContain(s);
  // The name is the page's one heading, and the board is not a control: nothing on it can be pressed or focused.
  await expect(g.locator("h1")).toHaveCount(1);
  await expect(g.locator("h1")).toHaveText(`Kathak ${RUN}`);
  expect(await sign.evaluate((el) => el.querySelectorAll("a, button, [role=button], [tabindex]").length)).toBe(0);
  expect(await sign.evaluate((el) => getComputedStyle(el).cursor)).not.toBe("pointer");
  await expect(g.getByText("No photo yet")).toHaveCount(0);
  await settled(g);
  await expectNothingPrivate(read, secrets);

  // The picture WhatsApp shows: this page's own, small enough for a chat, its name drawn as letters.
  const og = await g.locator('meta[property="og:image"]').getAttribute("content");
  expect(og).toMatch(new RegExp(`/og/p/${code}\\?v=[0-9a-z]+$`));
  const address = new URL(og!).pathname + new URL(og!).search;
  const img = await g.request.get(address);
  expect(img.status()).toBe(200);
  expect(img.headers()["content-type"]).toBe("image/png");
  expect(img.headers()["x-sign-name"]).toBe("letters");
  const body = await img.body();
  expect(body.length, "WhatsApp leaves out a preview picture of 600 KB or more").toBeLessThan(300_000);
  expect([body.readUInt32BE(16), body.readUInt32BE(20)]).toEqual([1200, 630]);
  // A changed page gets a new address for its picture, so WhatsApp asks again; the same page keeps its own.
  sql(`update public.business set name = ${q(`Nritya ${RUN}`)} where id = '${biz}'`);
  await g.goto(`/p/${code}`);
  const next = await g.locator('meta[property="og:image"]').getAttribute("content");
  expect(next).toMatch(new RegExp(`/og/p/${code}\\?v=[0-9a-z]+$`));
  expect(next).not.toBe(og);
  // A name in Hindi is drawn too (joined letters, as outlines); a script the font doesn't hold leaves the name out.
  for (const [name, how] of [["मीरा की नृत्य कक्षा", "letters"], ["ਪੰਜਾਬੀ ਰਸੋਈ", "none"], ["Riya's रसोई", "letters"]] as const) {
    sql(`update public.business set name = ${q(name)} where id = '${biz}'`);
    const r = await g.request.get(`/og/p/${code}?v=${encodeURIComponent(name)}`);
    expect(r.status(), name).toBe(200);
    expect(r.headers()["x-sign-name"], name).toBe(how);
    expect((await r.body()).length).toBeLessThan(300_000);
  }
  // Paused: the plain picture, and the page keeps a quiet board with no kind's colour.
  sql(`update public.business set name = ${q(`Nritya ${RUN}`)}, status = 'paused', status_reason = 'host_asked' where id = '${biz}'`);
  const quiet = await g.request.get(`/og/p/${code}?v=paused`);
  expect(quiet.status()).toBe(200);
  expect(quiet.headers()["x-sign-name"]).toBe("none");
  await g.goto(`/p/${code}`);
  await expect(g.getByTestId("sign-paused")).toBeVisible();
  await expect(g.getByTestId("sign")).toHaveCount(0);
  await Promise.all([guest.close(), h.context.close()]);
});

test("F2-4 · two pages of one kind can be told apart, and a page's board is the same wherever it stands", async ({ browser, baseURL }) => {
  test.setTimeout(90_000);
  const RUN = tag();
  const h = await hostOf(browser, baseURL!, "Meera", "Iyer");
  const looks = new Set<string>();
  const guest = await browser.newContext();
  await returning(guest, baseURL!);
  const g = await guest.newPage();
  let mine = "";
  for (let i = 0; i < 6; i++) {
    const biz = newPage(h.id, "class", "dance", `Dance ${i} ${RUN}`);
    await g.goto(`/p/${codeOf(biz)}`);
    const sign = g.getByTestId("sign");
    const look = `${await sign.getAttribute("data-frame")} ${await sign.getAttribute("data-rule")}`;
    expect(look).toMatch(/^(solid|double|dashed|dotted) [0-3]$/);
    looks.add(look);
    if (i === 0) mine = look;
    // Where the board's colour comes from the kind, not the button: white letters on the class violet.
    if (i === 0) expect(await sign.evaluate((el) => [getComputedStyle(el).color, getComputedStyle(el.querySelector(".sign-name")!).color])).toEqual(["rgb(255, 255, 255)", "rgb(255, 255, 255)"]);
  }
  expect(looks.size, [...looks].join(" | ")).toBeGreaterThanOrEqual(2);
  // The first page's board on My page would be the last one made (a host's screen shows her newest page); so look at the
  // same page again as a guest after a rename: the board doesn't change with the name.
  const first = sql(`select id from public.business where name = ${q(`Dance 0 ${RUN}`)}`);
  sql(`update public.business set name = ${q(`Renamed ${RUN}`)} where id = '${first}'`);
  await g.goto(`/p/${codeOf(first)}`);
  const again = g.getByTestId("sign");
  expect(`${await again.getAttribute("data-frame")} ${await again.getAttribute("data-rule")}`).toBe(mine);
  await Promise.all([guest.close(), h.context.close()]);
});
