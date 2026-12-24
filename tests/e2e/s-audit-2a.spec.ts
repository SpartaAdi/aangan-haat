import { existsSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test, type Page } from "./fixtures";
import { hasLocalSupabase, localEnv, noHorizontalOverflow, returning, settled, untilLive } from "./helpers";
import { fastSignIn } from "./fast-signin";
import { q, sql, tag, uuid, type Person } from "./phone-helpers";

/**
 * S-AUDIT run 2a — against the LOCAL Supabase. The rules themselves are pgTAP (saudit2a_*.test.sql); here is what a
 * person sees: which word can't stay on a page and what to do, and a page's status after it is closed and opened again.
 */
test.skip(!hasLocalSupabase, "needs a local Supabase (.env.local) — see docs/STATE.md");

const RUN = tag();

function page(owner: string, type: string, category: string, name: string, extra = "'draft', null, null"): { id: string; code: string } {
  const id = uuid(
    sql(`insert into public.business (owner_id, type, category, name, location_kind, tower_id, audience, bio, timings_note, host_states_at, status, published_at, status_reason)
         values ('${owner}', '${type}', '${category}', ${q(name)}, 'tower', (select id from public.tower where code = 'B2'), '{everyone}',
                 'Twelve years of work from home in Tulip Violet.', 'Mon to Sat, 11 AM to 6 PM', now(), ${extra}) returning id`),
  );
  return { id, code: sql(`select page_code from public.business where id = '${id}'`) };
}
const pick = (who: Person, baseURL: string, id: string) =>
  who.context.addCookies([{ name: "aangan_page", value: id, url: baseURL, httpOnly: true, sameSite: "Lax" }]);

test.describe("page content rules", () => {
  async function toName(p: Page, type: RegExp, category: string, other?: string) {
    await p.goto("/onboarding/host");
    await untilLive(p.locator("body"));
    await p.getByRole("button", { name: type }).click();
    await p.getByRole("button", { name: "Continue" }).click();
    await p.waitForURL(/s=2/);
    await p.getByRole("button", { name: category, exact: true }).click();
    if (other) await p.getByLabel("What is it called?").fill(other);
    await p.getByRole("button", { name: "Continue" }).click();
    await p.waitForURL(/s=3/);
  }

  test("@critical a new service page: the name says which word can't stay and what to do", async ({ page: p, context, baseURL }) => {
    await returning(context, baseURL!);
    await toName(p, /Service/, "Tailoring & alterations");
    await p.getByLabel("Page name").fill("Home tiffin");
    await expect(p.getByTestId("nogo-name")).toHaveText("“tiffin” is food. Food goes on a food page, with an FSSAI number. Please take it out, or make a food page.");
    await expect(p.getByRole("button", { name: "Continue" })).toBeDisabled();
    await p.getByLabel("Page name").fill("Asha B2-102");
    await expect(p.getByTestId("nogo-name")).toContainText("looks like a flat number");
    await p.getByLabel("Page name").fill("Asha Tailoring, Tower B2");
    await expect(p.getByTestId("nogo-name")).toHaveCount(0);
  });

  test("a class page: teaching is fine, taking orders isn't; Hindi says the same", async ({ page: p, context, baseURL }) => {
    await returning(context, baseURL!);
    await toName(p, /Class or coaching/, "Other", "Baking");
    await expect(p.getByLabel("Page name")).toBeVisible();
    await returning(context, baseURL!, "hi");
    await p.reload();
    await settled(p);
    const name = p.locator("section input").first();
    await untilLive(name);
    await name.fill("Biryani workshop");
    await expect(p.getByTestId("nogo-name")).toHaveCount(0);
    await name.fill("Asha tiffin service");
    await expect(p.getByTestId("nogo-name")).toContainText("“tiffin” खाना बेचने जैसा लगता है");
    expect(await noHorizontalOverflow(p)).toBe(true);
  });

  test("@critical an item, the About and a direct call are refused the same way; a price change on an old page is not", async ({ browser, baseURL, playwright }) => {
    const host = await fastSignIn(browser, baseURL!, "Kavita", "Rao", true);
    const svc = page(host.id, "service", "tailoring", `Kavita Tailoring ${RUN}`);
    await pick(host, baseURL!, svc.id);
    const p = host.page;
    await p.goto("/host/catalog/item");
    await p.locator("#name").fill("Chicken biryani");
    await p.locator("#price").fill("300");
    await p.getByTestId("save-catalog-item").click();
    await expect(p.getByTestId("food-error")).toContainText("“Chicken” is food");
    await expect(p.locator("#name")).toHaveValue("Chicken biryani");
    await p.goto("/host/bio");
    await untilLive(p.locator("textarea"));
    await p.locator("textarea").fill("Blouses, falls and hems, call 98765 43210 any day after ten.");
    await p.getByRole("button", { name: "Save" }).click();
    await expect(p.getByRole("alert").filter({ hasText: "phone number" })).toBeVisible();
    // Straight to the database, without the app.
    const env = localEnv();
    const cookie = (await host.context.cookies()).filter((c) => /auth-token/.test(c.name)).sort((a, b) => a.name.localeCompare(b.name)).map((c) => c.value).join("");
    const token = JSON.parse(Buffer.from(cookie.replace(/^base64-/, ""), "base64url").toString()).access_token as string;
    const api = await playwright.request.newContext({ baseURL: env.SUPABASE_URL, extraHTTPHeaders: { apikey: env.SUPABASE_PUBLISHABLE_KEY!, Authorization: `Bearer ${token}` } });
    const res = await api.patch(`/rest/v1/business?id=eq.${svc.id}`, { data: { name: "Kavita Tiffin" } });
    expect(res.status()).toBe(400);
    expect((await res.json()).hint).toBe("made_food");
    const ok = await api.patch(`/rest/v1/business?id=eq.${svc.id}`, { data: { timings_note: "Tue to Sun, 10 AM to 5 PM" } });
    expect(ok.status()).toBe(204);
    await api.dispose();
  });
});

test.describe("page status rules", () => {
  test("@critical a page keeps its status when it is closed and opened again", async ({ browser, baseURL }) => {
    const host = await fastSignIn(browser, baseURL!, "Nisha", "Verma", true);
    const mine = page(host.id, "class", "dance", `Nisha Dance ${RUN}`, "'paused', now(), 'child_safety'");
    const p = host.page;
    await p.goto("/profile/delete");
    await untilLive(p.getByTestId("delete-account"));
    await p.getByTestId("delete-account").locator("summary").click();
    await p.getByTestId("delete-account-yes").click();
    await expect(p.getByTestId("delete-pending")).toBeVisible();
    // While the deletion waits, nothing opens.
    await p.goto("/host/pages");
    await p.getByTestId("pages-reopen").click();
    await expect(p.getByTestId("pages-leaving")).toBeVisible();
    await p.goto("/profile/delete");
    await p.getByTestId("delete-keep").click();
    await expect(p.getByTestId("delete-kept")).toBeVisible();
    await p.goto("/host/pages");
    await p.getByTestId("pages-reopen").click();
    await expect.poll(() => sql(`select status || ' ' || status_reason || ' ' || (closed_at is null) from public.business where id = '${mine.id}'`)).toBe("paused child_safety true");
    await p.goto(`/p/${mine.code}`);
    await expect(p.getByRole("heading", { name: "This page is paused" })).toBeVisible();
  });

  test("@critical Publish says when a page can't go live yet, and why", async ({ browser, baseURL }) => {
    const host = await fastSignIn(browser, baseURL!, "Reena", "Shah", true);
    page(host.id, "class", "dance", `Reena Dance ${RUN}`, "'paused', now(), 'child_safety'");
    const second = page(host.id, "service", "tailoring", `Reena Tailoring ${RUN}`);
    await pick(host, baseURL!, second.id);
    await host.page.goto("/host/publish");
    await expect(host.page.getByTestId("publish-blocked")).toBeVisible();
    await expect(host.page.getByRole("button", { name: /^Publish/ })).toHaveCount(0);
  });
});

/** The fake sender's log (same path logic as src/lib/adapters/push/server.ts). */
const PUSH_LOG = process.env.FAKE_PUSH_LOG || join(tmpdir(), "aangan-fake-push.jsonl");
type Sent = { profile: string; endpoint: string; title: string; body: string; tag: string; url: string };
const sentTo = (profile: string): Sent[] =>
  existsSync(PUSH_LOG) ? readFileSync(PUSH_LOG, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l) as Sent).filter((s) => s.profile === profile) : [];

test.describe("a report or complaint reaches an admin phone", () => {
  const phone = (profile: string, end: string, origin: string) =>
    sql(`insert into public.push_subscription (profile_id, endpoint, p256dh, auth, origin)
         values ('${profile}', 'https://push.example.invalid/${profile}/${end}', '${"k".repeat(64)}', '${"a".repeat(22)}', '${origin}')`);

  test("@critical one neutral alert each, to every phone with alerts on; a refused alert never blocks the report", async ({ browser, baseURL }) => {
    test.setTimeout(90_000);
    const origin = new URL(baseURL!).origin;
    const [admin, host, neighbour] = await Promise.all([
      fastSignIn(browser, baseURL!, "Asha", "Admin"),
      fastSignIn(browser, baseURL!, "Hina", "Host", true),
      fastSignIn(browser, baseURL!, "Nita", "Neighbour"),
    ]);
    sql(`update public.profile set roles = '{resident,admin}' where id = '${admin.id}'`);
    sql(`insert into public.consent (profile_id, purpose, granted, text_version, locale) values ('${admin.id}', 'alerts', true, 'launch-1', 'en')`);
    phone(admin.id, "one", origin);
    phone(admin.id, "two", origin);
    phone(admin.id, "refused", origin); // this push service says no
    const mine = page(host.id, "class", "dance", `Hina Kathak ${RUN}`, "'live', now(), null");

    const p = neighbour.page;
    await p.goto(`/report/${mine.code}`);
    await p.getByTestId("report-reason-child_safety").click();
    await p.getByTestId("report-note").fill("Something about the class worries me");
    await p.getByTestId("report-send").click();
    await expect(p.getByTestId("report-done")).toHaveAttribute("data-r", "sentPaused");
    await expect.poll(() => sentTo(admin.id).length, { timeout: 15_000 }).toBe(2);

    await p.goto("/profile/help");
    const box = p.locator("textarea").last();
    await untilLive(box);
    await box.fill("The app shows the wrong tower on my page");
    await p.getByTestId("complaint-send").click();
    await expect(p.getByTestId("complaint-sent")).toBeVisible();
    await expect.poll(() => sentTo(admin.id).length, { timeout: 15_000 }).toBe(4);

    for (const a of sentTo(admin.id)) {
      expect(a).toMatchObject({ title: "Aangan", body: "Something new in Admin. Tap to see.", url: "/admin" });
      expect(`${a.title} ${a.body}`).not.toMatch(/Hina|Nita|Kathak|safety|report|complaint/i);
    }
    expect(new Set(sentTo(admin.id).map((a) => a.tag)).size).toBe(2); // two events, each rings
    expect(sentTo(host.id)).toHaveLength(0);
    expect(sentTo(neighbour.id)).toHaveLength(0);
    sql(`update public.profile set roles = '{resident}' where id = '${admin.id}'`);
  });
});

test.describe("What you agreed to", () => {
  test("@critical lists the Host Agreement; taking back alerts forgets every phone", async ({ browser, baseURL }) => {
    const host = await fastSignIn(browser, baseURL!, "Rima", "Host", true);
    sql(`insert into public.host_agreement_acceptance (profile_id, version, locale) values ('${host.id}', 'launch-1', 'en')`);
    sql(`insert into public.consent (profile_id, purpose, granted, text_version, locale) values ('${host.id}', 'alerts', true, 'launch-1', 'en')`);
    for (const end of ["one", "two"])
      sql(`insert into public.push_subscription (profile_id, endpoint, p256dh, auth, origin)
           values ('${host.id}', 'https://push.example.invalid/${host.id}/${end}', '${"k".repeat(64)}', '${"a".repeat(22)}', '${new URL(baseURL!).origin}')`);
    const p = host.page;
    await p.goto("/profile/consents");
    await expect(p.getByTestId("consent-host-agreement")).toContainText("Host Agreement");
    await expect(p.getByTestId("consent-host-agreement")).toContainText("version launch-1");
    await p.getByTestId("take-back-alerts").locator("summary").click();
    await p.getByTestId("take-back-alerts-yes").click();
    await expect(p.getByTestId("consent-done")).toBeVisible();
    expect(sql(`select count(*) from public.push_subscription where profile_id = '${host.id}'`)).toBe("0");
    expect(await noHorizontalOverflow(p)).toBe(true);
  });
});

test.describe("the class consent sentence", () => {
  test("@critical the version saved is the version shown, in English and in Hindi", async ({ browser, baseURL }) => {
    test.setTimeout(90_000);
    const host = await fastSignIn(browser, baseURL!, "Meher", "Host", true);
    const mine = page(host.id, "class", "dance", `Meher Kathak ${RUN}`, "'live', now(), null");
    const batch = uuid(sql(`insert into public.batch (business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle) values ('${mine.id}', 'Evening', '{1,3}', '17:00', '18:00', '5-7', 10, 1500, 'monthly') returning id`));
    for (const [locale, words] of [["en", "Attendance is deleted 90 days after Tara leaves the class."], ["hi", "Tara के क्लास छोड़ने के 90 दिन बाद अटेंडेंस हटा दी जाएगी।"]] as const) {
      const parent = await fastSignIn(browser, baseURL!, "Paro", "Parent", false, { locale });
      const child = uuid(sql(`insert into public.student (business_id, parent_phone, parent_name, child_first_name, age_band) values ('${mine.id}', '${parent.mobile.replace(/\D/g, "")}', 'Paro', 'Tara', '5-7') returning id`));
      sql(`insert into public.enrollment (batch_id, student_id) values ('${batch}', '${child}')`);
      const p = parent.page;
      await p.goto("/activities");
      const card = p.getByTestId("match-card");
      await expect(card.getByTestId("match-consent")).toContainText(words);
      await untilLive(card.getByTestId("match-yes"));
      await card.getByTestId("match-consent-box").check();
      await card.getByTestId("match-yes").click();
      await expect(p.getByTestId("match-card")).toHaveCount(0);
      expect(sql(`select text_version || '|' || granted || '|' || locale from public.consent where profile_id = '${parent.id}' and purpose = 'child_data' and subject_ref = '${child}'`)).toBe(`child-5|true|${locale}`);
    }
  });
});
