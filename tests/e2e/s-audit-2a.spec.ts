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
