import { execFileSync } from "node:child_process";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { hasLocalSupabase, nameAndConsent, noHorizontalOverflow, randomMobile, returning, signInWithMobile } from "./helpers";

/**
 * S7d · Close this page (Aditya, 11 Dec) — against the LOCAL Supabase.
 * One login with a live class page (a batch, a student), a page paused by Aangan and a never-published draft:
 * Your pages offers Close only on the live page (paused: a one-line "write to us"; the draft keeps Delete) · the
 * confirm states the computed counts, offers the Excel download and a parents' note with Copy + WhatsApp · Close →
 * off the public link, batch archived, student left, listed under Closed, the slot is free again · Your page on a
 * closed page shows the closed state → Open again works. Rules, refusals and the nightly delete: pgTAP s7d_close_page.
 */
test.skip(!hasLocalSupabase, "needs a local Supabase (.env.local) — see docs/STATE.md");
test.describe.configure({ mode: "serial" });

const DB = process.env.LOCAL_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
function sql(query: string): string {
  return execFileSync("psql", [DB, "-X", "-q", "-t", "-A", "-v", "ON_ERROR_STOP=1", "-c", query], { encoding: "utf8" }).trim();
}
const digits = (v: string) => v.replace(/\D/g, "");
const uuid = (v: string) => {
  if (!/^[0-9a-f-]{36}$/.test(v)) throw new Error(`bad uuid: ${v}`);
  return v;
};
const RUN = Array.from({ length: 5 }, () => "abcdefghijklmnopqrstuvwxyz"[Math.floor(Math.random() * 26)]).join("");

let context: BrowserContext;
let p: Page;
let hostId = "";
const LIVE = { name: `Priya's Kathak ${RUN}`, id: "", code: "", batch: "" };
const PAUSED = { name: `Priya's Stitching ${RUN}`, id: "" };
const DRAFT = { name: `Priya's Art ${RUN}`, id: "" };

const page = (name: string) => p.getByTestId("pages-item").filter({ hasText: name });

test.describe("S7d · Close this page", () => {
  test("setup: a live class page with a batch and a student, a paused page, a never-published draft", async ({ browser, baseURL }) => {
    test.setTimeout(120_000);
    context = await browser.newContext();
    await returning(context, baseURL!);
    p = await context.newPage();
    const mobile = randomMobile();
    await p.goto("/signin/phone?as=host");
    await signInWithMobile(p, mobile);
    await nameAndConsent(p, "Priya", "Sharma");
    await p.waitForURL((u) => !u.pathname.startsWith("/signin"));
    hostId = uuid(sql(`select id from public.profile where phone = '91${digits(mobile)}'`));
    const insert = (name: string, type: string, category: string, extra: string) =>
      uuid(
        sql(`insert into public.business (owner_id, type, category, name, location_kind, tower_id, audience, bio, host_states_at${extra ? ", status, published_at, status_reason" : ""})
             values ('${hostId}', '${type}', '${category}', '${name.replace(/'/g, "''")}', 'tower', (select id from public.tower where code = 'B2'), '{5-7}',
                     'Small groups, every week.', now()${extra}) returning id`),
      );
    LIVE.id = insert(LIVE.name, "class", "dance", ", 'live', now(), null");
    PAUSED.id = insert(PAUSED.name, "service", "tailoring", ", 'paused', now(), 'other'");
    DRAFT.id = insert(DRAFT.name, "class", "art_craft", "");
    LIVE.code = sql(`select page_code from public.business where id = '${LIVE.id}'`);
    LIVE.batch = uuid(
      sql(`insert into public.batch (business_id, name, days, start_time, end_time, age_band, capacity, fee_amount, fee_cycle)
           values ('${LIVE.id}', 'Kathak ${RUN}', '{1,2,3,4,5,6,7}', '17:00', '18:00', '5-7', 10, 1500, 'monthly') returning id`),
    );
    sql(`with s as (insert into public.student (business_id, parent_phone, parent_name, child_first_name, age_band)
           values ('${LIVE.id}', '${randomMobile()}', 'Ritu', 'Meera', '5-7') returning id)
         insert into public.enrollment (batch_id, student_id) select '${LIVE.batch}', s.id from s`);
    sql(`update public.profile set last_mode = 'host' where id = '${hostId}'`);
    await p.waitForLoadState("networkidle");
  });

  test("1 · Close only on the live page; paused says write to us; the draft keeps Delete; 3 pages = no Make another", async () => {
    await p.goto("/host/pages");
    await expect(p.getByTestId("pages-item")).toHaveCount(3);
    await expect(page(LIVE.name).getByTestId("pages-close")).toBeVisible();
    await expect(page(PAUSED.name).getByTestId("pages-close")).toHaveCount(0);
    await expect(page(PAUSED.name).getByTestId("pages-paused-note")).toHaveText("Aangan has paused this page — write to us.");
    await expect(page(DRAFT.name).getByTestId("pages-close")).toHaveCount(0);
    await expect(page(DRAFT.name).getByTestId("pages-delete")).toBeVisible();
    await expect(p.getByTestId("pages-max")).toBeVisible();
    const box = await page(LIVE.name).getByTestId("pages-close").boundingBox();
    expect(box!.height).toBeGreaterThanOrEqual(44);
  });

  test("2 · the confirm states the counts, offers the Excel and a parents' note; Close → Closed group, the slot is free", async () => {
    await page(LIVE.name).getByTestId("pages-close").click();
    await expect(p).toHaveURL(new RegExp(`/host/pages\\?close=${LIVE.id}#close-confirm$`));
    const confirm = p.getByTestId("close-confirm");
    await expect(confirm).toContainText(`Close “${LIVE.name}”?`);
    await expect(confirm).toContainText("Your page goes off Aangan today.");
    await expect(p.getByTestId("close-counts")).toHaveText("Its 1 batch ends today and 1 student is marked as left.");
    await expect(confirm).toContainText("Parents are not told automatically.");
    await expect(p.getByTestId("close-export")).toBeVisible();
    await expect(p.getByTestId("close-note-text")).toHaveText(`Hi! I'm closing ${LIVE.name} on Aangan from today. For fees or anything else, message me here. — Priya`);
    await expect(p.getByTestId("close-note-wa")).toHaveAttribute("href", /^https:\/\/wa\.me\/\?text=/);
    await expect(p.getByTestId("close-note-copy")).toBeVisible();
    // Never a flat number or a child's name on this screen.
    await expect(confirm).not.toContainText("Meera");
    expect(await noHorizontalOverflow(p)).toBe(true);
    for (const id of ["close-yes", "close-no"]) expect((await p.getByTestId(id).boundingBox())!.height).toBeGreaterThanOrEqual(48);

    await p.getByTestId("close-yes").click();
    await expect(p.getByTestId("pages-closed")).toBeVisible();
    await expect(p.getByTestId("pages-item")).toHaveCount(2);
    const closed = p.getByTestId("pages-closed-item");
    await expect(closed).toHaveCount(1);
    await expect(closed).toContainText(LIVE.name);
    await expect(closed).toContainText(/Closed on .+ · deleted for good on .+/);
    await expect(closed.getByTestId("pages-reopen")).toBeVisible();
    // Closed pages don't count toward the 3.
    await expect(p.getByTestId("pages-make")).toBeVisible();
    await expect(p.getByTestId("pages-max")).toHaveCount(0);

    expect(sql(`select status || ' ' || (closed_at is not null) || ' ' || (published_at is not null) from public.business where id = '${LIVE.id}'`)).toBe("draft true true");
    expect(sql(`select active from public.batch where id = '${LIVE.batch}'`)).toBe("f");
    expect(sql(`select string_agg(status, ',') from public.enrollment where batch_id = '${LIVE.batch}'`)).toBe("left");
    expect(sql(`select n from public.audit_log where action = 'page.closed' and actor_id = '${hostId}'`)).toBe("1");
  });

  test("3 · the public link no longer shows the page", async () => {
    const res = await p.goto(`/p/${LIVE.code}`);
    expect(res?.status()).toBe(404);
    await expect(p.getByRole("heading", { name: LIVE.name })).toHaveCount(0);
  });

  test("4 · Your page on the closed page: the closed state → Open again", async ({ baseURL }) => {
    await context.addCookies([{ name: "aangan_page", value: LIVE.id, url: baseURL!, httpOnly: true, sameSite: "Lax" }]);
    await p.goto("/host");
    const closed = p.getByTestId("page-closed");
    await expect(closed).toContainText("This page is closed");
    await expect(closed).toContainText(LIVE.name);
    await expect(closed).toContainText(/deleted for good on .+ unless you open it again/);
    await expect(p.getByTestId("page-live")).toHaveCount(0);
    expect(await noHorizontalOverflow(p)).toBe(true);
    await p.getByTestId("page-reopen").click();
    await p.waitForURL(/\/host\?reopened=1$/);
    await expect(p.getByTestId("page-reopened")).toBeVisible();
    await expect(p.getByTestId("page-switch-name")).toHaveText(LIVE.name);
    expect(sql(`select closed_at is null from public.business where id = '${LIVE.id}'`)).toBe("t");
    // It is back among the open pages (a draft now), with Close again; batches stay ended.
    await p.goto("/host/pages");
    await expect(p.getByTestId("pages-closed-item")).toHaveCount(0);
    await expect(page(LIVE.name).getByTestId("pages-close")).toBeVisible();
    expect(sql(`select active from public.batch where id = '${LIVE.batch}'`)).toBe("f");
  });
});
