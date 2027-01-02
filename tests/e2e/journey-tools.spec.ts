import type { Page } from "@playwright/test";
import { extraOn, newVisit, staysAway, undoIsGone } from "./extra-tools";
import { expect, test } from "./fixtures";
import { hasLocalSupabase, settled, untilLive, watchRequests } from "./helpers";
import { hostOf } from "./journey-helpers";
import { addDays, crossedMidnightCheck, istToday, notNearIstMidnight, sql, tag, uuid } from "./phone-helpers";
import { newBatch, newPage, newStudent } from "./r2b-seed";

/** R5a, journey 6 · extra tools with one host over two months. (The tip on a quiet Today: calm-tip.spec.ts.) */
test.skip(!hasLocalSupabase, "needs a local Supabase");
test.afterEach(crossedMidnightCheck);

const ALL = ["waitlist", "second_class", "pause_fee", "discounts", "fee_types", "poster"] as const;

test("J6 · extra tools: the offer, on, its first step; the reminder waits for Undo; two months of it; stop; every tool on at once", async ({ browser, baseURL }) => {
  test.setTimeout(240_000);
  await notNearIstMidnight(15);
  // As in r4b-tools.spec.ts: the release was long ago for this database.
  sql(`update private.app_setting set value = '2026-01-01T00:00:00Z' where key = 'extra_tools_since'`);
  const [RUN, TODAY] = [tag(), istToday()];
  const host = await hostOf(browser, baseURL!, "Meera", "Iyer");
  const p = host.page;
  const id = uuid(host.id);
  const page = newPage(host.id, "class", "dance", `Kathak ${RUN}`);
  sql(`update public.business set published_at = now() - interval '40 days' where id = '${page}'`);
  const batch = newBatch(page, "Beginners", { cap: 2, from: "06:00", to: "07:00" });
  const kids = ["Aarav", "Diya"].map((n) => newStudent(page, batch, n));
  for (let d = 1; d <= 4; d++)
    sql(`insert into public.attendance (batch_id, enrollment_id, student_id, session_date, status, marked_at)
         select e.batch_id, e.id, e.student_id, '${addDays(TODAY, -d)}', 'present', '${addDays(TODAY, -d)} 12:00+05:30' from public.enrollment e where e.id = '${kids[0]!.id}'`);
  // One family brings both: a reason for Discounts, once the waitlist is on.
  sql(`update public.student set parent_phone = '${kids[0]!.phone.replace(/\D/g, "")}' where business_id = '${page}'`);
  const reminder = p.getByTestId("tool-reminder");
  const tool = (k: string) => p.getByTestId(`tool-${k}`);
  const toast = (text: string) => p.locator("[data-sonner-toast]").filter({ hasText: text }).first();

  /** Days go by: everything the account remembers about its tools lies that much further back. A new visit begins. */
  const later = async (days: number) => {
    sql(`update public.host_extra set on_at = on_at - interval '${days} days', opened_at = opened_at - interval '${days} days', used_at = used_at - interval '${days} days',
           quiet_until = case when quiet_until = 'infinity' then quiet_until else quiet_until - interval '${days} days' end where profile_id = '${id}';
         delete from public.attendance where batch_id = '${batch}' and session_date = '${TODAY}'`);
    await newVisit(p);
  };
  /** Today → Mark attendance → everyone → Done: a finished job, back on Today. */
  const job = async (o: Page = p) => {
    await o.goto("/host/today");
    await untilLive(o.getByTestId("tile-attendance"));
    await o.getByTestId("tile-attendance").click();
    await untilLive(o.getByTestId("all-present"));
    await o.getByTestId("all-present").click();
    await expect(o.getByTestId("att-undo")).toBeVisible(); // F4: the one Undo, beside the stamp
    await o.getByTestId("att-done").click();
    await o.mouse.move(2, 2);
    await o.waitForURL("**/host/today");
  };
  const quiet = async (why: string) => {
    const idle = watchRequests(p);
    await job();
    await idle();
    await undoIsGone(p);
    await staysAway(reminder, why);
  };

  // 1 · The full batch offers a waitlist; one tap turns it on and opens it right there.
  await p.goto(`/host/batches/${batch}`);
  const offer = p.getByTestId("offer-waitlist");
  await untilLive(offer.getByTestId("offer-turn-on"));
  await offer.getByTestId("offer-turn-on").click();
  await expect.poll(() => extraOn(id, "waitlist")).toBe("true");
  await p.waitForURL(`**/host/batches/${batch}/waitlist*`); // the tap itself leads there (R5b: opening it a second time collided with that)
  await expect(p.getByTestId("wait-empty")).toBeVisible();

  // 2 · After a job: Undo stood in Mark attendance's bar (F4), so on Today nothing floats over the page; the question
  //     rests first, then comes once, about a tool she doesn't have.
  await later(16);
  await job();
  await expect(p.locator("[data-sonner-toast], [data-undo]")).toHaveCount(0);
  await staysAway(reminder, "right after coming back");
  await expect(reminder).toBeVisible({ timeout: 20_000 });
  await expect(reminder).toHaveAttribute("data-tool", "discounts");
  await reminder.getByTestId("reminder-not-now").click();
  await expect(reminder).toBeHidden();
  const asked = () => sql(`select no_count || ' ' || (quiet_until::date - now()::date) from public.host_extra where profile_id = '${id}' and tool = 'reminder'`);
  await expect.poll(asked).toBe("1 15");

  // 3 · Two months: quiet for 14 days, asks after 15, quiet for 29, asks after 30, and "Don't remind me" ends it.
  await later(14);
  await quiet("day 14 after the first Not now");
  await later(2);
  await job();
  await expect(reminder).toBeVisible({ timeout: 20_000 });
  await reminder.getByTestId("reminder-not-now").click();
  await expect.poll(asked).toBe("2 30");
  await later(29);
  await quiet("day 29 after the second");
  await later(2);
  await job();
  await expect(reminder).toBeVisible({ timeout: 20_000 });
  await reminder.getByTestId("reminder-never").click();
  await expect.poll(() => sql(`select quiet_until = 'infinity' from public.host_extra where profile_id = '${id}' and tool = 'reminder'`)).toBe("t");
  await later(60);
  await quiet("60 days after Don't remind me");

  // 4 · Every tool on, each with one tap on its own line; the daily job keeps its taps, and Off deletes nothing.
  for (const k of ALL) {
    await p.goto("/host/more/tools");
    await expect(tool(k)).toBeVisible();
    if ((await tool(k).getAttribute("data-on")) === "true") continue;
    await untilLive(tool(k).getByTestId("tool-turn-on"));
    await tool(k).getByTestId("tool-turn-on").click();
    await expect.poll(() => extraOn(id, k), k).toBe("true");
    await settled(p);
  }
  await p.goto("/host/more/tools");
  for (const k of ALL) await expect(tool(k)).toHaveAttribute("data-on", "true");
  await p.goto("/host/today");
  await expect(p.locator('[data-testid^="tile-"]')).toHaveCount(3);
  await later(0);
  await job();
  expect(sql(`select count(*) from public.attendance where batch_id = '${batch}' and session_date = '${TODAY}' and status = 'present'`)).toBe("2");
  // The waitlist holds a neighbour; hidden and shown again, the name is still there.
  sql(`update public.batch set capacity = 2 where id = '${batch}'`);
  await p.goto("/host/more/tools");
  await untilLive(tool("waitlist").getByRole("switch"));
  await tool("waitlist").getByRole("switch").click();
  await expect(toast("Off. Nothing is deleted.")).toBeVisible();
  await expect.poll(() => extraOn(id, "waitlist")).toBe("false");
  await toast("Off. Nothing is deleted.").getByRole("button", { name: "Undo" }).click();
  await expect.poll(() => extraOn(id, "waitlist")).toBe("true");
  await host.context.close();
});
