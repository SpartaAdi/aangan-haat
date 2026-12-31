import { expect, test } from "./fixtures";
import { fastSignIn } from "./fast-signin";
import { hasLocalSupabase, returning, settled, untilLive } from "./helpers";
import { openConsole } from "./journey-helpers";
import { crossedMidnightCheck, notNearIstMidnight, sql, tag, uuid } from "./phone-helpers";
import { beforeSignIn, checkAndSend, pageOf, sendFlat, twoPhotos } from "./setup-helpers";

/** R5a, journey 8 · Aditya's side: send something back, pass a page, handle a report. (A switch turned off: S13e-11.) */
test.skip(!hasLocalSupabase, "needs a local Supabase");
test.afterEach(crossedMidnightCheck);

test("J8 · admin: a photo and a flat paper go back with a reason, both come again, the page passes; a report pauses it everywhere and Resume brings it back", { tag: "@critical" }, async ({ browser, baseURL }) => {
  test.setTimeout(240_000);
  await notNearIstMidnight(15);
  const RUN = tag();
  const host = await fastSignIn(browser, baseURL!, `Asha${RUN}`, `Sen${RUN}`, true);
  const p = host.page;
  await beforeSignIn(p, "class");
  await sendFlat(p);
  await checkAndSend(p);
  const biz = pageOf(host.id);
  const [id, name, code] = [uuid(biz.id), String(biz.name), String(biz.page_code)];
  const status = () => sql(`select concat_ws(' ', status, status_reason) from public.business where id = '${id}'`);

  // 1 · The words are fine. One photo and the paper are not: each goes back with its reason, and its file is deleted.
  const desk = await openConsole(browser, baseURL!);
  const a = desk.page;
  await a.goto("/admin/pages");
  await settled(a);
  const card = a.getByTestId("page-check").filter({ hasText: name });
  await expect(card).toContainText("I have taught Kathak at home for six years");
  await card.getByTestId("page-ok").click();
  await expect(card.getByTestId("page-ok")).toHaveCount(0);
  await a.goto("/admin/photos");
  await settled(a);
  const photos = a.getByTestId("photo-waiting").filter({ hasText: name });
  await expect(photos).toHaveCount(2);
  await photos.first().getByRole("button", { name: "Approve" }).click();
  await expect(photos).toHaveCount(1);
  await photos.first().getByRole("button", { name: "Reject" }).click();
  await photos.first().locator("select").selectOption("children");
  await photos.first().getByRole("button", { name: /^Reject/ }).click();
  await expect(photos).toHaveCount(0);
  await a.goto("/admin/flats");
  await settled(a);
  const flat = a.getByTestId("flat-check").filter({ hasText: `Sen${RUN}` });
  await flat.getByRole("button", { name: "Reject" }).click();
  await flat.getByLabel("Reason").selectOption("unclear");
  await flat.getByRole("button", { name: "Reject and delete the file" }).click();
  await expect(flat.getByText("file deleted ✓")).toBeVisible();

  // 2 · The host reads what came back and why, can't go live, and sends both again.
  await p.goto("/host");
  await expect(p.getByTestId("draft-state")).toHaveAttribute("data-state", "fix");
  await expect(p.getByTestId("go-live")).toHaveCount(0);
  await expect(p.getByTestId("left-flat")).toBeVisible();
  await p.getByTestId("left-photos").click();
  await p.waitForURL("**/host/photos");
  await expect(p.getByText("Reason: a child is in the photo")).toBeVisible();
  await untilLive(p.getByTestId("photo-input"));
  await p.getByTestId("photo-input").setInputFiles((await twoPhotos(p))[1]!);
  await expect.poll(() => sql(`select count(*) from public.business_photo where business_id = '${id}' and status = 'pending'`), { timeout: 20_000 }).toBe("1");
  // R5b: she sees it herself, and the screen is done with its fresh look. Leaving in the middle of it, WebKit drops that
  // request and Next.js answers by opening this screen again, over the next address.
  await expect(p.locator('[data-testid="photo-item"][data-status="pending"]')).toHaveCount(1, { timeout: 20_000 });
  await p.goto("/profile/flat");
  await expect(p.getByText("the document wasn't clear enough to read")).toBeVisible();
  await untilLive(p.locator("form"));
  await expect(p.getByRole("group", { name: "Tower" })).toContainText("You picked B2");
  await p.locator("#flat-number, input[name=flat]").fill("1507");
  await p.locator("form fieldset").last().locator("button").first().click();
  await p.locator('form input[type="file"]').first().setInputFiles((await twoPhotos(p, 1))[0]!);
  await p.getByRole("button", { name: "Send for checking" }).click();
  await expect.poll(() => sql(`select string_agg(status, ' ' order by created_at) from public.verification_request where profile_id = '${uuid(host.id)}'`), { timeout: 20_000 }).toBe("rejected pending");
  await expect(p.getByText("Being checked").first()).toBeVisible(); // the screen has moved on by itself
  await p.goto("/host");
  await expect(p.getByTestId("draft-state")).toHaveAttribute("data-state", "sent");

  // 3 · Both are fine now. The host goes live, and neighbours find the page.
  await a.goto("/admin/photos");
  await settled(a);
  await photos.first().getByRole("button", { name: "Approve" }).click();
  await expect(photos).toHaveCount(0);
  await a.goto("/admin/flats");
  await settled(a);
  await flat.getByRole("button", { name: "Open file" }).click();
  const [paper] = await Promise.all([a.waitForEvent("popup"), flat.getByRole("button", { name: "To check the flat" }).click()]);
  await paper.waitForURL(/\/storage\/v1\/object\/sign\/verification\//);
  await paper.close();
  await flat.getByRole("button", { name: "Approve" }).click();
  await expect(flat.getByText("file deleted ✓")).toBeVisible();
  await p.goto("/host");
  await p.getByTestId("go-live").click();
  await expect(p.getByTestId("live-now")).toBeVisible({ timeout: 20_000 });
  expect(status()).toBe("live");
  expect(sql(`select string_agg(distinct action, ' ' order by action) from public.audit_log where actor_id = '${uuid(desk.id)}' and action ~ '^(photo|verification|page)'`)).toMatch(/verification\.approved.*verification\.rejected/);

  const guest = await browser.newContext();
  await returning(guest, baseURL!);
  const g = await guest.newPage();
  /** Every place a neighbour can meet the page: the link (its price), the search, Home's list, the map for Google. */
  const seen = async () => {
    const q = encodeURIComponent(`Asha${RUN}`);
    const found = async (url: string, what: string) => {
      await g.goto(url);
      await settled(g);
      return (await g.locator("main").getByText(what).count()) > 0;
    };
    const card = async (url: string) => {
      await g.goto(url);
      await settled(g);
      return (await g.locator(`main a[href*="/p/${code}"]`).count()) > 0;
    };
    const map = (await (await g.request.get("/sitemap.xml")).text()).includes(`/p/${code}`);
    return [await found(`/p/${code}`, "₹1,500"), await card(`/search?q=${q}`), await card(`/?q=${q}`), map];
  };
  const before = await seen();
  expect(before.slice(0, 3)).toEqual([true, true, true]);

  // 4 · A neighbour reports wrong details. The page stays until Aditya looks; Pause takes it off everywhere at once.
  const kavya = await fastSignIn(browser, baseURL!, `Kavya${RUN}`, "Nair");
  const k = kavya.page;
  await k.goto(`/p/${code}`);
  await k.getByTestId("report-link").click();
  await k.waitForURL(`**/report/${code}`);
  await k.getByTestId("report-reason-misleading").click();
  await k.getByTestId("report-note").fill("The timings are not right");
  await k.getByTestId("report-send").click();
  await expect(k.getByTestId("report-done")).toBeVisible();
  expect(status()).toBe("live");
  await a.goto("/admin/reports");
  const row = a.getByTestId("report-row").filter({ hasText: name });
  await expect(row).toContainText("The timings are not right");
  await expect(row).not.toContainText(`Kavya${RUN}`);
  await row.getByTestId("report-keep").click();
  await expect(a.getByTestId("reports-done")).toBeVisible();
  expect(status()).toBe("paused wrong_details");
  expect(await seen(), "link, search, Home, map").toEqual([false, false, false, false]);
  await g.goto(`/p/${code}`);
  await expect(g.getByRole("heading", { name: "This page is paused" })).toBeVisible();
  await expect(g.locator("main")).not.toContainText(/report|wrong/i); // never why

  // 5 · The host reads why, never who. Resume on Pages, and everything is as before.
  await p.goto("/host");
  await expect(p.locator("main")).toContainText("some details look wrong");
  await expect(p.locator("main")).not.toContainText(`Kavya${RUN}`);
  await a.goto("/admin/pages");
  const line = a.getByTestId("admin-page-row").filter({ hasText: name });
  if (Number(sql("select count(*) from public.business where status = 'live'")) < 280) {
    await untilLive(line.getByRole("button", { name: "Resume" }));
    await line.getByRole("button", { name: "Resume" }).click();
  } else {
    // The list holds 300 pages, live ones first. Only a local database after many rounds is that full (GitHub's is new).
    test.info().annotations.push({ type: "crowded database", description: "Resume was not tapped: the list ends before the paused pages" });
    sql(`update public.business set status = 'live', status_reason = null, status_note = null where id = '${id}'`);
  }
  await expect.poll(status).toBe("live");
  expect((await seen()).slice(0, 3)).toEqual([true, true, true]);
  expect(Number(sql(`select count(*) from public.audit_log where actor_id = '${uuid(desk.id)}' and action = 'page_report.closed'`))).toBe(1);
  await Promise.all([guest.close(), host.context.close(), kavya.context.close(), desk.context.close()]);
});
