import { existsSync, writeFileSync } from "node:fs";
import { fastSignIn } from "../../../tests/e2e/fast-signin";
import { expect, test } from "../../../tests/e2e/fixtures";
import { cantCome, untilLive } from "../../../tests/e2e/helpers";
import { hostOf } from "../../../tests/e2e/journey-helpers";
import { digits, sql, tag } from "../../../tests/e2e/phone-helpers";
import { newBatch, newPage, newStudent, TODAY } from "../../../tests/e2e/r2b-seed";

/** How to run it: swap.sh beside this file. Two builds are needed, so it is a probe and not part of the suite. */
const DIR = `${process.env.SWAP}/`;
const swap = async (ask: "go" | "back", done: "new" | "old") => {
  writeFileSync(DIR + ask, "");
  await expect.poll(() => existsSync(DIR + done), { timeout: 40_000 }).toBe(true);
};

test("screens left open while a new version goes live: the host's mark and the parent's note are still saved, and the next screen is the new one", async ({ browser, baseURL }) => {
  test.setTimeout(200_000);
  if (!existsSync(`${DIR}old`)) await swap("back", "old");
  const RUN = tag();
  const host = await hostOf(browser, baseURL!, "Asha", "Menon");
  const neha = await fastSignIn(browser, baseURL!, "Neha", "Gupta");
  const biz = newPage(host.id, "class", "dance", `Kathak ${RUN}`, `asha${RUN}@okaxis`);
  const batch = newBatch(biz, `Kathak ${RUN}`, { from: "00:01", to: "23:58" });
  newStudent(biz, batch, "Aarav");
  newStudent(biz, batch, "Riya", { parent: "Neha", profile: neha.id, phone: digits(neha.mobile) });
  const [h, r] = [host.page, neha.page];
  await h.goto("/host/today");
  await h.evaluate(() => navigator.serviceWorker.ready.then(() => 1));
  await h.goto(`/host/attendance/${batch}/${TODAY}`);
  const aarav = h.getByTestId("att-row").filter({ hasText: "Aarav" });
  await untilLive(aarav.getByRole("button").first());
  await r.goto("/");
  await r.evaluate(() => navigator.serviceWorker.ready.then(() => 1));
  await r.reload();
  await untilLive(r.getByTestId("cant-come").first());

  await swap("go", "new");
  await aarav.getByRole("button").first().click();
  await expect.poll(() => sql(`select count(*) from public.attendance where batch_id = '${batch}' and status = 'absent'`)).toBe("1");
  await expect(aarav.getByTestId("att-retry")).toHaveCount(0);
  await (await cantCome(r)).getByTestId("btn-absent").click();
  await expect.poll(() => sql(`select count(*) from public.attendance_notice n join public.enrollment e on e.id = n.enrollment_id where e.batch_id = '${batch}'`)).toBe("1");
  // The next screen comes from the new version, whole.
  await h.locator('nav a[href="/host/today"]').first().click();
  await expect(h.locator("main")).toContainText("Riya");
  await expect(h.getByTestId("error-screen")).toHaveCount(0);
  await Promise.all([host.context.close(), neha.context.close()]);
});
