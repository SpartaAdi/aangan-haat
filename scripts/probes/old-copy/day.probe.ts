import { existsSync, writeFileSync } from "node:fs";
import { fastSignIn } from "../../../tests/e2e/fast-signin";
import { expect, test } from "../../../tests/e2e/fixtures";
import { settled } from "../../../tests/e2e/helpers";
import { hostOf } from "../../../tests/e2e/journey-helpers";
import { addDays, digits, sql, tag } from "../../../tests/e2e/phone-helpers";
import { newBatch, newJob, newOrder, newPage, newStudent, TODAY } from "../../../tests/e2e/r2b-seed";

/** R5b · the other daily jobs, on screens that were open when a new version went live. How to run it: swap.sh beside this file. */
const DIR = `${process.env.SWAP}/`;
const swap = async (ask: "go" | "back", done: "new" | "old") => {
  writeFileSync(DIR + ask, "");
  await expect.poll(() => existsSync(DIR + done), { timeout: 40_000 }).toBe(true);
};

test("orders, jobs, fees, trials and messages are still saved from a screen of the version before", async ({ browser, baseURL }) => {
  test.setTimeout(200_000);
  if (!existsSync(`${DIR}old`)) await swap("back", "old");
  const run = tag();
  const [host, neha] = await Promise.all([hostOf(browser, baseURL!, "Asha", "Menon"), fastSignIn(browser, baseURL!, "Neha", "Gupta")]);
  const biz = newPage(host.id, "class", "dance", `Kathak ${run}`, `asha${run}@okaxis`);
  const kitchen = newPage(host.id, "food", "tiffin", `Kitchen ${run}`, `asha${run}@okaxis`);
  const tailor = newPage(host.id, "service", "tailoring", `Tailor ${run}`, `asha${run}@okaxis`);
  const batch = newBatch(biz, `Kathak ${run}`);
  const riya = newStudent(biz, batch, "Riya", { parent: "Neha", profile: neha.id, phone: digits(neha.mobile) });
  sql(`insert into public.menu_item (business_id, name, price_paise, unit, veg_mark, allergens) values ('${kitchen}', 'Rajma rice', 14000, 'plate', 'veg', '{milk}')`);
  newOrder(kitchen, "Sana", "Rajma rice", 2, 14000, TODAY);
  newJob(tailor, "Kavita", "Blouse", 1, 50000, TODAY);
  sql(`insert into public.trial_request (business_id, batch_id, slot_date, slot_start, slot_end, requester_id, for_self, child_first_name, age_band, child_key, status)
       values ('${biz}', '${batch}', '${addDays(TODAY, 2)}', '17:00', '18:00', '${neha.id}', false, 'Tara', '5-7', 'tara', 'requested')`);
  const open = async (path: string) => {
    const p = await host.context.newPage();
    p.setDefaultTimeout(8000);
    await p.goto(path);
    await settled(p);
    return p;
  };
  const [orders, jobs, fees, trials, message] = await Promise.all([
    open(`/host/food/orders?page=${kitchen}`), open(`/host/catalog/jobs?page=${tailor}`), open(`/host/fees?p=${biz}`), open("/host/trials"), open("/host/message?kind=cancel"),
  ]);
  await swap("go", "new");

  const jobsDone: [string, () => Promise<unknown>, () => string, string][] = [
    ["order collected", () => orders.getByTestId("order-collected").first().click(), () => sql(`select status from public.food_order where business_id = '${kitchen}'`), "collected"],
    ["job done", () => jobs.getByRole("button", { name: /Done/ }).first().click(), () => sql(`select status from public.catalog_job where business_id = '${tailor}'`), "done"],
    ["fee paid in cash", async () => { await fees.getByTestId("pay-ask").first().click(); await fees.getByTestId("pay-cash").first().click(); }, () => sql(`select status || ' ' || paid_method from public.due where enrollment_id = '${riya.id}'`), "paid cash"],
    ["trial accepted", () => trials.getByTestId("trial-accept").click(), () => sql(`select status from public.trial_request where business_id = '${biz}'`), "accepted"],
    ["no class", () => message.getByTestId("msg-send").click(), () => sql(`select count(*) from public.batch_cancel where batch_id = '${batch}'`), "1"],
  ];
  const lost: string[] = [];
  for (const [name, tap, now, want] of jobsDone) {
    const got = await tap().then(() => expect.poll(now, { timeout: 8000 }).toBe(want)).then(() => "", (e) => `${now()} (${String(e).split("\n")[0]!.slice(0, 120)})`);
    console.log(`${name}: ${got || "saved"}`);
    if (got) lost.push(name);
  }
  expect(lost, "not saved from the open screen").toEqual([]);
  await Promise.all([host.context.close(), neha.context.close()]);
});
