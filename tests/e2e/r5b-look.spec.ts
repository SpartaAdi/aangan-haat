import { expect, test } from "@playwright/test";
import { fastSignIn } from "./fast-signin";
import { settled } from "./helpers";
import { sql, tag } from "./phone-helpers";
import { newOrder, newPage, newTiffin, TODAY } from "./r2b-seed";

test("R5b-8 · a big amount on My page never runs into the number beside it, in Hindi with Bigger text at 320 px", async ({ browser, baseURL }) => {
  const h = await fastSignIn(browser, baseURL!, "Asha", "Menon", true);
  const food = newPage(h.id, "food", "cakes_bakes", `Kitchen ${tag()}`);
  sql(`update public.profile set last_mode = 'host' where id = '${h.id}'`);
  newOrder(food, "Sana", "Plum cake", 99, 156000, TODAY); // ₹1,54,440
  newTiffin(food, "Lunch", 300000, ["Kavita"]); // the third number, beside the money
  await h.context.addCookies([{ name: "NEXT_LOCALE", value: "hi", url: baseURL! }, { name: "aangan_text", value: "large", url: baseURL! }]);
  await h.page.setViewportSize({ width: 320, height: 640 });
  await h.page.goto("/host");
  await settled(h.page, h.page.getByTestId("month-part"));
  // The ink of each number, not its box: the box was always a tidy third.
  const ink = await h.page.getByTestId("month-part").locator("dd").evaluateAll((all) =>
    all.map((el) => {
      const r = document.createRange();
      r.selectNodeContents(el);
      const b = r.getBoundingClientRect();
      return { words: el.textContent, left: b.left, right: b.right };
    }),
  );
  expect(ink.map((x) => x.words)).toContain("₹1,57,440");
  for (const [i, x] of ink.slice(1).entries()) expect(x.left - ink[i]!.right, `between ${ink[i]!.words} and ${x.words}`).toBeGreaterThanOrEqual(8);
  expect(ink.at(-1)!.right).toBeLessThanOrEqual(320 - 8);
  await h.context.close();
});
