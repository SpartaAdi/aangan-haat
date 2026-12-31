import { expect, test } from "./fixtures";
import { fastSignIn } from "./fast-signin";
import { settled, untilLive } from "./helpers";
import { hostOf } from "./journey-helpers";
import { addDays, sql, tag } from "./phone-helpers";
import { newBatch, newPage, TODAY } from "./r2b-seed";

/** Run R5b · the lists R5a didn't try with the phone's Back. Orders, jobs, menu, services, tiffin list, students, waitlist,
 *  fees of a kitchen, tools and saved pages were right (tried by a probe); trial requests were not. */
test("R5b-9 · Back to the trial requests: what she answered stands there, and nothing asks her again", async ({ browser, baseURL }) => {
  const run = tag();
  const host = await hostOf(browser, baseURL!, "Asha", "Menon");
  const neha = await fastSignIn(browser, baseURL!, "Neha", "Gupta");
  const biz = newPage(host.id, "class", "dance", `Kathak ${run}`);
  const batch = newBatch(biz, `Kathak ${run}`);
  for (const [child, day, status] of [["Tara", 2, "requested"], ["Ira", -1, "accepted"]] as const)
    sql(`insert into public.trial_request (business_id, batch_id, slot_date, slot_start, slot_end, requester_id, for_self, child_first_name, age_band, child_key, status)
         values ('${biz}', '${batch}', '${addDays(TODAY, day)}', '17:00', '18:00', '${neha.id}', false, '${child}', '5-7', '${child}', '${status}')`);
  const p = host.page;
  await p.goto("/host/trials");
  const row = (child: string) => p.getByTestId("trial-request").filter({ hasText: child });
  await untilLive(row("Tara").getByTestId("trial-accept"));
  await row("Tara").getByTestId("trial-accept").click();
  await expect(row("Tara").getByTestId("trial-request-done")).toHaveAttribute("data-done", "accepted");
  await row("Ira").getByTestId("trial-enrol").click();
  await expect(row("Ira").getByTestId("trial-request-done")).toHaveAttribute("data-done", "enrolled");
  await settled(p);
  await p.locator('nav a[href="/host/today"]').first().click();
  await p.waitForURL("**/host/today");
  await settled(p);
  await p.goBack();
  await p.waitForURL("**/host/trials");
  await expect(row("Tara").getByTestId("trial-request-done")).toHaveAttribute("data-done", "accepted");
  await expect(row("Ira").getByTestId("trial-request-done")).toHaveAttribute("data-done", "enrolled");
  await expect(p.getByTestId("trial-accept").or(p.getByTestId("trial-enrol"))).toHaveCount(0);
  // Asked for anew, the server speaks: Tara's trial is ahead, Ira is a student now.
  await p.reload();
  await expect(row("Tara")).toHaveAttribute("data-state", "accepted");
  await expect(row("Tara").getByTestId("trial-request-done")).toHaveCount(0);
  await expect(row("Ira")).toHaveCount(0);
  await Promise.all([host.context.close(), neha.context.close()]);
});
