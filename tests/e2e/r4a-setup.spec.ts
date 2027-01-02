import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { fastSignIn } from "./fast-signin";
import { animationsDone, FAKE_SMS_CODE, hasLocalSupabase, randomMobile, returning, settled, untilLive, toChoices } from "./helpers";
import { expectFits, q, sameUser, sql, tag, uuid } from "./phone-helpers";
import { beforeSignIn, next, nextButton, onStep, sendFlat, tapTooEarly, twoPhotos } from "./setup-helpers";

/**
 * Redesign R4a · becoming a host, the screens (docs/plans/redesign/PLAN.md part 8).
 *  1. "Step X of Y" is counted for this person: a new one, a signed-in one, a parent with a confirmed flat, and food.
 *  2. Screen 1: four choices on the first screen, and an example that holds no invented fact.
 *  3. What is wrong or missing is named at its box, and by Next.
 *  4. What was typed and picked survives: before the code has loaded, Back, a closed app, no connection.
 *  5. Host states: every line by hand, word for word. Food: number and six ticks, nothing ticked beforehand.
 *  6. A photo that didn't go up stays, with "Try again".
 * Sending, checking and Go live: r4a-live.spec.ts.
 */
test.skip(!hasLocalSupabase, "needs a local Supabase");

const RUN = tag();
const tooEarly = (p: Page) => tapTooEarly(nextButton(p));
const step = (p: Page) => p.getByTestId("setup-step");
const kept = (p: Page) => p.evaluate(() => JSON.parse(localStorage.getItem("aangan.hostDraft.v1") ?? "null") as Record<string, unknown> | null);

test("R4a-1 · “Step X of Y” is true for each person: 8 for a new host, 9 with food, 7 signed in, 6 with a confirmed flat", async ({ browser, context, baseURL }) => {
  test.setTimeout(90_000);
  await returning(context, baseURL!);
  const p = await context.newPage();
  await p.goto("/onboarding/host");
  await expect(step(p)).toHaveText("Step 1 of 8");
  await settled(p);
  await p.getByTestId("kind-class").click();
  await expect(step(p)).toHaveText("Step 2 of 8");
  await p.goBack();
  await expect(step(p)).toHaveText("Step 1 of 8");
  await p.getByTestId("kind-food").click();
  await expect(step(p)).toHaveText("Step 2 of 9");

  const signedIn = await fastSignIn(browser, baseURL!, "Isha", "Rao", true);
  await expect(step(signedIn.page)).toHaveText("Step 1 of 7");
  await signedIn.page.getByTestId("kind-class").click();
  await expect(step(signedIn.page)).toHaveText("Step 2 of 7");
  await signedIn.context.close();

  const parent = await fastSignIn(browser, baseURL!, "Neha", "Jain");
  sql(`update public.profile set flat_status = 'verified', flat_no = 'A3-1204', tower_id = (select id from public.tower where code = 'A3') where id = '${uuid(parent.id)}'`);
  await parent.page.goto("/onboarding/host");
  await expect(step(parent.page)).toHaveText("Step 1 of 6");
  await settled(parent.page);
  await parent.page.getByTestId("kind-class").click();
  // The tower is known: it isn't asked again, and it can't be another one.
  await expect(parent.page.getByText("At my home (Tower A3)")).toBeVisible();
  await expect(parent.page.getByText("Change", { exact: true })).toHaveCount(0);
  await parent.context.close();
});

test("R4a-2 · screen 1: four choices without scrolling at 320 px, and an example with no name, number, rating or price in it", async ({ browser, baseURL }) => {
  test.setTimeout(60_000);
  for (const locale of ["en", "hi"] as const) {
    const context = await browser.newContext({ viewport: { width: 320, height: 640 } });
    await returning(context, baseURL!, locale);
    const p = await context.newPage();
    await p.goto("/onboarding/host");
    await settled(p);
    for (const k of ["class", "food", "service", "made"]) await expect(p.getByTestId(`kind-${k}`), `${k} in ${locale}`).toBeInViewport({ ratio: 1 });
    // "Event" is only there while its switch is on.
    await expect(p.getByTestId("kind-event")).toHaveCount(0);
    const example = p.getByTestId("example-page");
    await expect(example).toContainText(locale === "en" ? "Example" : "उदाहरण");
    for (const label of locale === "en" ? ["Your photos", "Days and time", "Your price", "Book free trial"] : ["आपकी फ़ोटो", "दिन और समय", "आपका दाम"]) await expect(example).toContainText(label);
    expect(await example.innerText()).not.toMatch(/[0-9०-९₹★]|verified|parents|earn/i);
    await expect(example.locator("img")).toHaveCount(0);
    await context.close();
  }
});

test("R4a-3 · what is missing is named: at the box when it is left, and by Next; the message goes as soon as it is right", async ({ context, baseURL }) => {
  test.setTimeout(60_000);
  await returning(context, baseURL!);
  const p = await context.newPage();
  await p.goto("/onboarding/host");
  await settled(p);
  await p.getByTestId("kind-class").click();
  await onStep(p, "basics");
  await tooEarly(p);
  await expect(p.getByTestId("need-kind")).toHaveText("Pick what it is");
  await p.getByRole("button", { name: "Dance", exact: true }).click();
  await expect(p.getByTestId("need-kind")).toHaveCount(0);
  await tooEarly(p);
  await expect(p.getByTestId("need-tower")).toBeVisible();
  await p.getByRole("radio", { name: "B7", exact: true }).click();
  await expect(p.getByTestId("need-tower")).toHaveCount(0);
  await next(p);
  await onStep(p, "first");
  for (const d of ["Mon", "Thu"]) await p.getByRole("button", { name: d, exact: true }).click();
  await p.getByRole("button", { name: "6 PM", exact: true }).click();
  await p.getByRole("button", { name: "8–10", exact: true }).click();
  // Nothing is said while the box is still empty and untouched.
  await expect(p.getByTestId("need-fee")).toHaveCount(0);
  await tooEarly(p);
  await onStep(p, "first");
  await expect(p.getByTestId("need-fee")).toHaveText("Add the fee");
  const fee = p.locator('input[name="price"]');
  await fee.fill("15oo");
  await fee.blur();
  await expect(p.getByTestId("need-fee")).toHaveText("Only a number, like 1500.");
  await fee.fill("1500");
  await expect(p.getByTestId("need-fee")).toHaveCount(0);
  await next(p);
  await onStep(p, "photos");
  await tooEarly(p);
  await expect(p.getByTestId("need-photos")).toBeVisible();
  await p.getByTestId("setup-later").click();
  await onStep(p, "states");

  // A wrong mobile, on the sign-in screen: at the box, when the person leaves it.
  await p.goto("/signin");
  await settled(p);
  const mobile = p.getByLabel("Mobile number");
  await mobile.fill("98765");
  await mobile.blur();
  await expect(p.locator("main").getByRole("alert")).toHaveText("Type a 10-digit mobile starting with 6, 7, 8 or 9.");
  await mobile.fill("9876543210");
  await expect(p.locator("main").getByRole("alert")).toHaveCount(0);
});

/** Where "Next" stands. The bar slides in once with the screen: read only when nothing moves any more. */
async function restingY(p: Page) {
  await animationsDone(p.locator("body"));
  return Math.round((await p.getByTestId("setup-next").boundingBox())!.y);
}

test("R5-1 · “Next” stays under the finger when “Later” goes away beside it: the tap counts", async ({ browser, baseURL }) => {
  test.setTimeout(60_000);
  const h = await fastSignIn(browser, baseURL!, "Nita", "Rao", true);
  sql(`insert into public.business (owner_id, type, category, name, location_kind, tower_id, audience) values ('${h.id}', 'class', 'dance', ${q(`Nita ${tag()}`)}, 'tower', (select id from public.tower where code = 'B2'), '{5-7}');
    update public.profile set roles = '{resident,host}', tower_id = (select id from public.tower where code = 'B2') where id = '${h.id}'`);
  const p = h.page;
  await p.goto("/onboarding/setup?s=flat&r=f");
  await settled(p);
  await p.locator("input[name=flat]").fill("1507");
  // The paper's name also opens the phone's own file picker: not in this test.
  await p.evaluate(() => { HTMLInputElement.prototype.click = () => undefined; });
  await p.locator("form fieldset").last().locator("button").first().click();
  await expect(p.getByTestId("setup-later")).toBeVisible();
  const before = await restingY(p);
  const box = (await p.getByTestId("setup-next").boundingBox())!;
  await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await p.mouse.down();
  await p.locator('form input[type="file"]').first().setInputFiles((await twoPhotos(p, 1))[0]!);
  await expect(p.getByTestId("setup-later")).toBeHidden();
  // A pressed button shrinks by a hair, which is the 1 px.
  expect(Math.abs((await restingY(p)) - before), "Next must not move").toBeLessThanOrEqual(2);
  await p.mouse.up();
  await p.waitForURL((u) => !u.search.includes("s=flat"), { timeout: 20_000 });
  expect(sql(`select status from public.verification_request where profile_id = '${h.id}'`)).toBe("pending");
});

test("R4a-4 · typed words and picked photos survive Back, a closed app and no connection; Next works offline", async ({ context, baseURL }) => {
  test.setTimeout(90_000);
  await returning(context, baseURL!);
  let p = await context.newPage();
  await p.goto("/onboarding/host");
  await settled(p);
  await p.getByTestId("kind-service").click();
  await onStep(p, "basics");
  await p.getByRole("button", { name: "Tailoring & alterations", exact: true }).click();
  await p.getByRole("textbox", { name: "Page name" }).fill(`Rekha tailoring ${RUN}`);
  await p.getByRole("radio", { name: "B12", exact: true }).click();
  // The lift: no connection. The screens are here already.
  await expect.poll(() => p.evaluate(() => performance.getEntriesByType("resource").filter((r) => r.name.includes("/chunks/")).length)).toBeGreaterThan(3);
  await context.setOffline(true);
  await next(p);
  await onStep(p, "first");
  await p.locator('input[name="item"]').fill("Blouse stitching");
  await p.goBack();
  await onStep(p, "basics");
  await expect(p.getByRole("textbox", { name: "Page name" })).toHaveValue(`Rekha tailoring ${RUN}`);
  await p.goForward();
  await onStep(p, "first");
  await expect(p.locator('input[name="item"]')).toHaveValue("Blouse stitching");
  await p.locator('input[name="price"]').fill("450");
  await next(p);
  await onStep(p, "photos");
  await context.setOffline(false);
  await p.getByTestId("photo-input").setInputFiles(await twoPhotos(p, 3));
  await expect(p.getByTestId("kept-photos").locator("li")).toHaveCount(3, { timeout: 20_000 });
  // The app is closed, and opened again at its first address: it goes on where they were, with everything in it.
  await p.close();
  p = await context.newPage();
  await p.goto("/onboarding/host");
  await onStep(p, "photos");
  await expect(p.getByTestId("kept-photos").locator("li")).toHaveCount(3);
  await expect(p.getByTestId("page-so-far")).toContainText(`Rekha tailoring ${RUN}`);
  await expect(p.getByTestId("page-so-far")).toContainText("Blouse stitching · ₹450");
  // An address further on than the answers reach opens the screen that still needs something.
  await p.goto("/onboarding/host?s=5");
  await onStep(p, "states");
  // Nothing has left the phone: nobody has signed in.
  expect(sql(`select count(*) from public.business where name = ${q(`Rekha tailoring ${RUN}`)}`)).toBe("0");
});

test("R4a-5 · a slow phone: a choice tapped and words typed before the page's code has loaded are kept", async ({ context, baseURL }) => {
  test.setTimeout(60_000);
  await returning(context, baseURL!);
  const p = await context.newPage();
  await p.goto("/onboarding/host");
  await settled(p);
  await p.getByTestId("kind-class").click();
  await onStep(p, "basics");
  await p.close();
  const slow = await context.newPage();
  let open!: () => void;
  const gate = new Promise<void>((d) => (open = d));
  await slow.route("**/_next/static/chunks/**", async (r) => (await gate, r.continue()));
  // Before any code: the four choices are links that already carry the choice.
  await slow.goto("/onboarding/host?new=1", { waitUntil: "commit" });
  await slow.getByTestId("kind-made").click();
  await slow.waitForURL("**kind=made**", { waitUntil: "commit" });
  open();
  await onStep(slow, "basics");
  await expect(step(slow)).toHaveText("Step 2 of 8");
  await expect.poll(async () => (await kept(slow))?.type).toBe("made");
});

test("R4a-5b · a slow phone: the flat, the FSSAI number and the lines about the host, typed before the code has loaded, are kept", async ({ browser, baseURL }) => {
  test.setTimeout(90_000);
  const cook = await fastSignIn(browser, baseURL!, "Rekha", "Nair", true);
  const id = uuid(cook.id);
  sql(`insert into public.business (owner_id, type, category, name, location_kind, tower_id, audience) values ('${id}', 'food', 'tiffin', ${q(`Tiffin ${RUN}`)}, 'tower', (select id from public.tower where code = 'B2'), '{everyone}')`);
  let open!: () => void;
  let gate = Promise.resolve();
  await cook.page.route("**/_next/static/chunks/**", async (r) => (await gate, r.continue()));
  for (const [s, box, words] of [["flat", 'input[name="flat"]', "804"], ["food", "#fssai", "22420000000019"], ["send", "textarea[name=text]", "Home food for twelve years, less oil and fresh every morning."]] as const) {
    gate = new Promise<void>((d) => (open = d));
    await cook.page.goto(`/onboarding/setup?s=${s}`, { waitUntil: "commit" });
    await cook.page.locator(box).fill(words);
    open();
    await settled(cook.page);
    await untilLive(cook.page.locator(box));
    // The app knows them too, not only the box: the button no longer names this one.
    await tapTooEarly(s === "send" ? cook.page.getByTestId("setup-send") : nextButton(cook.page));
    await expect(cook.page.locator(box), s).toHaveValue(words);
    await expect(cook.page.getByTestId({ flat: "flat-need-flat", food: "need-fssai", send: "need-bio" }[s]), s).toHaveCount(0);
  }
  // Closed and opened again: the words about the host and the number are still there.
  await cook.page.unroute("**/_next/static/chunks/**");
  for (const [s, box, words] of [["food", "#fssai", "22420000000019"], ["send", "textarea[name=text]", "Home food for twelve years, less oil and fresh every morning."]] as const) {
    await cook.page.goto(`/onboarding/setup?s=${s}`);
    await expect(cook.page.locator(box), s).toHaveValue(words);
  }
  await cook.context.close();
});

test("R4a-6 · Host states: seven lines word for word, none answered beforehand, and Next names the one that is missing", { tag: "@critical" }, async ({ context, baseURL }) => {
  test.setTimeout(60_000);
  await returning(context, baseURL!);
  const p = await context.newPage();
  await p.addInitScript(() => {
    if (!localStorage.getItem("aangan.hostDraft.v1"))
      localStorage.setItem("aangan.hostDraft.v1", JSON.stringify({ v: 1, id: "7a7a7a7a-0000-4000-8000-000000000001", type: "class", category: "dance", categoryOther: "", name: "Dance class", nameIsSuggested: true, location: "tower", tower: "B2", audience: ["5-7"], first: { days: [1], start: "17:00", ages: "5-7", price: "1500" } }));
  });
  await p.goto("/onboarding/host?s=5");
  await onStep(p, "states");
  const lines = ["Smoke-free home", "Pets at home", "Air purifier at home", "Camera (CCTV) in the class area", "First-aid kit at hand", "Separate area for the class", "Parents may stay and watch"];
  const groups = p.locator('[data-need^="state-"]');
  await expect(groups).toHaveCount(7);
  for (const [i, l] of lines.entries()) await expect(groups.nth(i)).toContainText(l);
  await expect(p.locator('[role="radio"][aria-checked="true"]')).toHaveCount(0);
  await expect(p.getByText("Aangan doesn't check these.")).toBeVisible();
  await settled(p);
  for (const l of lines.filter((x) => x !== "Air purifier at home")) await p.getByRole("radiogroup", { name: l }).getByRole("radio", { name: "No" }).click();
  await tooEarly(p);
  await onStep(p, "states"); // not on to sign-in
  await expect(p.locator('[data-need="state-air_purifier"]').getByRole("alert")).toBeVisible();
  await expect(p.locator('[data-need^="state-"] [role="alert"]')).toHaveCount(1);
  await p.getByRole("radiogroup", { name: "Air purifier at home" }).getByRole("radio", { name: "Yes" }).click();
  await expect(p.locator('[data-need^="state-"] [role="alert"]')).toHaveCount(0);
  await next(p);
  await p.waitForURL("**/signin**");
  expect((await kept(p))?.answers).toEqual({ smoke_free: false, pets: false, air_purifier: true, camera: false, first_aid: false, separate_area: false, parents_watch: false });
});

test("R4a-7 · a photo that can't go up stays on the phone and says so; “Try again” sends it, once", async ({ context, baseURL }) => {
  test.setTimeout(90_000);
  await returning(context, baseURL!);
  const p = await context.newPage();
  await p.goto("/onboarding/host");
  await beforeSignIn(p, "class");
  await p.waitForURL("**/signin**");
  await settled(p);
  // Storage doesn't answer (a lift, a full network): sign-in goes on, the photos wait.
  await p.route("**/storage/v1/object/upload/**", (r) => r.abort());
  const mobile = randomMobile();
  await p.getByLabel("Mobile number").fill(mobile);
  await p.getByRole("button", { name: "Send code by SMS" }).click();
  await p.getByLabel("Enter the 6-digit code").fill(FAKE_SMS_CODE);
  await p.waitForURL("**/signin/name");
  await settled(p);
  await p.getByLabel("First name").fill("Meera");
  await toChoices(p);
  await p.getByLabel("I am 18 or older").check({ force: true });
  await p.getByLabel("I accept the Terms of Use and Privacy Notice").check({ force: true });
  await p.getByRole("button", { name: "Agree and continue" }).click();
  await onStep(p, "flat");
  const waiting = p.getByTestId("photos-waiting");
  await expect(waiting).toBeVisible({ timeout: 20_000 });
  await expect(waiting).toContainText("safe on this phone");
  const photos = () => sql(`select count(*) from public.business_photo f join public.business b on b.id = f.business_id join public.profile o on o.id = b.owner_id where o.phone = '91${mobile}' and f.status in ('pending', 'live')`);
  expect(photos()).toBe("0");
  await p.unroute("**/storage/v1/object/upload/**");
  await p.getByTestId("photos-again").click();
  await expect(waiting).toHaveCount(0, { timeout: 20_000 });
  await expect.poll(photos).toBe("2");
  // Everything typed before sign-in is in the account, once.
  expect(sql(`select b.name || '|' || (select count(*) from public.batch x where x.business_id = b.id) || '|' || (select count(*) from jsonb_object_keys(b.host_answers)) from public.business b join public.profile o on o.id = b.owner_id where o.phone = '91${mobile}'`)).toBe("Meera's Dance class|1|7");
  await p.reload();
  await onStep(p, "flat");
  expect(photos()).toBe("2");
});

test("R4a-8 · food: the FSSAI number and the six lines, none ticked beforehand; Next names what is missing", { tag: "@critical" }, async ({ browser, baseURL }) => {
  test.setTimeout(90_000);
  const cook = await fastSignIn(browser, baseURL!, "Sunita", "Rao", true);
  const p = cook.page;
  await beforeSignIn(p, "food", { photos: false });
  await sendFlat(p, "804");
  await onStep(p, "food");
  await settled(p);
  await expect(step(p)).toHaveText("Step 7 of 8");
  for (let i = 1; i <= 6; i++) await expect(p.getByTestId(`decl-${i}`)).not.toBeChecked();
  await tooEarly(p);
  await expect(p.getByTestId("need-fssai")).toBeVisible();
  await p.locator("#fssai").fill("2242000000001");
  await p.locator("#fssai").blur();
  await expect(p.getByTestId("need-fssai")).toContainText("14");
  await p.locator("#fssai").fill("22420000000019");
  await expect(p.getByTestId("need-fssai")).toHaveCount(0);
  for (const i of [1, 2, 3, 5, 6]) await p.getByTestId(`decl-${i}`).check();
  await tooEarly(p);
  await expect(p.getByTestId("need-line")).toBeVisible();
  await onStep(p, "food");
  expect(sql(`select count(*) from public.food_declaration d join public.business b on b.id = d.business_id where b.owner_id = '${uuid(cook.id)}'`), "five of six is not a yes").toBe("0");
  await p.getByTestId("decl-4").check();
  await next(p);
  await onStep(p, "send");
  expect(sql(`select b.fssai_no || '|' || b.fssai_status || '|' || (select count(*) from public.food_declaration d where d.business_id = b.id) from public.business b where b.owner_id = '${uuid(cook.id)}'`)).toBe("22420000000019|pending|1");
  await cook.context.close();
});

test("R4a-9 · one more page: the other pages and their students stay, and a confirmed flat isn't asked for again", async ({ browser, baseURL }) => {
  test.setTimeout(90_000);
  const host = await fastSignIn(browser, baseURL!, "Kavya", "Iyer", true);
  const id = uuid(host.id);
  sql(`update public.profile set flat_status = 'verified', flat_no = 'B5-704', tower_id = (select id from public.tower where code = 'B5') where id = '${id}'`);
  const first = uuid(sql(`insert into public.business (owner_id, type, category, name, location_kind, tower_id, audience, bio, host_states_at, status, published_at) values ('${id}', 'class', 'yoga_fitness', ${q(`Yoga ${RUN}`)}, 'tower', (select id from public.tower where code = 'B5'), '{adults}', 'Small groups, every morning.', now(), 'live', now()) returning id`));
  const batch = uuid(sql(`insert into public.batch (business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle) values ('${first}', 'Morning', '{1,3,5}', '07:00', '08:00', 'adults', 10, 2000, 'monthly') returning id`));
  sql(`with s as (insert into public.student (business_id, parent_phone, child_first_name, age_band, consent_state) values ('${first}', '${randomMobile()}', 'Ritu', 'adults', 'host_only') returning id) insert into public.enrollment (batch_id, student_id, joined_on, status) select '${batch}', id, current_date, 'active' from s`);
  sql(`insert into public.host_agreement_acceptance (profile_id, version, locale) values ('${id}', 'launch-1', 'hi')`);
  const p = host.page;
  await p.goto("/onboarding/host?new=1");
  await beforeSignIn(p, "made", { tower: null });
  await onStep(p, "send");
  await expect(step(p)).toHaveText("Step 6 of 6");
  // Signed in already: the suggested name had their name in it before it was saved.
  expect(sql(`select name from public.business where owner_id = '${id}' and type = 'made'`)).toBe("Kavya's Candles");
  expect(sql(`select string_agg(type || ' ' || status, ', ' order by created_at) from public.business where owner_id = '${id}'`)).toBe("class live, made draft");
  expect(sql(`select count(*) from public.enrollment e join public.batch b on b.id = e.batch_id where b.business_id = '${first}' and e.status = 'active'`)).toBe("1");
  // The Host Agreement was ticked with the first page: not asked again, not written again.
  await settled(p);
  await expect(p.getByTestId("host-agreement-tick")).toHaveCount(0);
  await p.locator("textarea[name=text]").fill("Soy candles, poured at home in small batches.");
  await p.locator('[data-need="when"] section button').first().click();
  await p.getByTestId("setup-send").click();
  await expect(p.getByTestId("setup-sent")).toBeVisible();
  expect(sql(`select count(*) || ' ' || min(locale) from public.host_agreement_acceptance where profile_id = '${id}'`)).toBe("1 hi");
  await host.context.close();
});

test("R4a-10 · a draft from the old set-up opens at the screen it still needs; old addresses land where the page stands", async ({ browser, context, baseURL }) => {
  test.setTimeout(90_000);
  // On the phone, not signed in: the draft as today's app wrote it.
  await returning(context, baseURL!);
  const p = await context.newPage();
  await p.goto("/");
  await p.evaluate(() => localStorage.setItem("aangan.hostDraft.v1", JSON.stringify({ v: 1, id: "7a7a7a7a-0000-4000-8000-000000000002", type: "class", category: "chess", categoryOther: "", name: "Chess with Arun", nameIsSuggested: false, location: "tower", tower: "A4", audience: ["8-10"] })));
  await p.goto("/onboarding/host");
  await onStep(p, "first");
  await expect(p.getByTestId("page-so-far")).toContainText("Chess with Arun");

  // In the account: saved by the old app, with photos missing, never sent.
  const old = await fastSignIn(browser, baseURL!, "Arun", "Mehta", true);
  const id = uuid(old.id);
  sql(`insert into public.business (owner_id, type, category, name, location_kind, tower_id, audience, bio) values ('${id}', 'class', 'chess', ${q(`Chess ${RUN}`)}, 'tower', (select id from public.tower where code = 'A4'), '{8-10}', 'Chess for beginners, small groups.')`);
  await old.page.goto("/host/publish");
  await old.page.waitForURL("**/onboarding/setup**");
  await onStep(old.page, "first");
  await expect(old.page.getByTestId("page-so-far")).toContainText(`Chess ${RUN}`);
  await old.page.goto("/host");
  await expect(old.page.getByTestId("draft-state")).toHaveAttribute("data-state", "draft");
  await expect(old.page.getByTestId("left-first")).toBeVisible();
  await expect(old.page.getByTestId("left-photos")).toBeVisible();
  await old.context.close();
});

test("R4a-11 · the screens fit with every message shown: 320 px, Hindi, Bigger text, the longest name", async ({ browser, baseURL }, info) => {
  test.setTimeout(120_000);
  const host = await fastSignIn(browser, baseURL!, "Meenakshisundaram", "Venkataramanan", true);
  const id = uuid(host.id);
  sql(`insert into public.business (owner_id, type, category, category_other, name, location_kind, tower_id, audience) values ('${id}', 'food', 'other', 'Rajasthanidalbaatichurmawithgheeandmore', 'Meenakshisundaramvenkataramanananddaughtershomekitchenfoods', 'tower', (select id from public.tower where code = 'B24'), '{everyone}')`);
  const who = await sameUser(browser, baseURL!, host, { width: 320, height: 640, locale: "hi", large: true });
  for (const s of ["first", "photos", "states", "flat", "food", "send"]) {
    await who.page.goto(`/onboarding/setup?s=${s}`);
    await onStep(who.page, s);
    await settled(who.page);
    await tapTooEarly(s === "send" ? who.page.getByTestId("setup-send") : nextButton(who.page));
    await onStep(who.page, s);
    await expectFits(who.page, info, `set-up ${s}`);
  }
  for (const path of ["/host", "/host/today"]) {
    await who.page.goto(path);
    await settled(who.page);
    await expectFits(who.page, info, `draft ${path}`);
  }
  await who.context.close();
  await host.context.close();
});
