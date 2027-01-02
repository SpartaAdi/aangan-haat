import { expect, test } from "./fixtures";
import { fastSignIn } from "./fast-signin";
import { hasLocalSupabase, noHorizontalOverflow, returning, settled } from "./helpers";
import { sql, tag } from "./phone-helpers";
import { newBatch, newPage } from "./r2b-seed";

/**
 * F3 · the small painted sign in Home's rows (DECISIONS.md A4; in a commit of its own, so it can come out alone).
 * Where a page has no photo, its row shows its sign as a small square: the kind's colour, its own frame, a drawing
 * and two letters of its name. Decoration only: it is hidden from screen readers, and nothing on it can be pressed.
 */
test.skip(!hasLocalSupabase, "needs a local Supabase (.env.local)");

const RUN = tag();
const ONE = `Kathak Kala ${RUN}`;
const TWO = `Nritya Sadan ${RUN}`;
const KITCHEN = `Rasoi Ghar ${RUN}`;
const SHOT = `Photo Studio ${RUN}`;

test("F3-26 · a row without a photo shows the page's small sign; two pages of one kind can be told apart; a photo keeps its place; Save stays clear of it", async ({ browser, baseURL }) => {
  test.setTimeout(90_000);
  const host = await fastSignIn(browser, baseURL!, "Sarla", "Mehta", true);
  const one = newPage(host.id, "class", "dance", ONE);
  newBatch(one, `Batch ${RUN}`, { fee: 900 });
  newPage(host.id, "class", "dance", TWO);
  newPage(host.id, "food", "tiffin", KITCHEN);
  const shot = newPage(host.id, "class", "art", SHOT);
  sql(`insert into public.business_photo (business_id, status, sort, width, height, moved_at) values ('${shot}', 'live', 0, 800, 600, now())`);
  await host.context.close();

  for (const view of [
    { width: 390, height: 844, locale: "en" as const, large: false },
    { width: 320, height: 568, locale: "hi" as const, large: true },
  ]) {
    const context = await browser.newContext({ viewport: { width: view.width, height: view.height } });
    await returning(context, baseURL!, view.locale);
    if (view.large) await context.addCookies([{ name: "aangan_text", value: "large", url: baseURL! }]);
    const p = await context.newPage();
    await p.goto("/");
    await settled(p);
    const row = (name: string) => p.getByTestId("feed-card").filter({ hasText: name });
    const sign = (name: string) => row(name).getByTestId("sign-square");

    // Two dance classes: the same colour and drawing, and each its own two letters.
    await expect(sign(ONE)).toHaveText("KK");
    await expect(sign(TWO)).toHaveText("NS");
    await expect(sign(ONE)).toHaveClass(/sign--class/);
    await expect(sign(KITCHEN)).toHaveClass(/sign--food/);
    await expect(sign(KITCHEN)).toHaveText("RG");
    const colour = (name: string) => sign(name).evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(await colour(ONE)).toBe(await colour(TWO));
    expect(await colour(ONE)).not.toBe(await colour(KITCHEN));
    // The frame comes from the page itself and is one of the sign's frames, the same one as on its page.
    for (const name of [ONE, TWO, KITCHEN]) expect(await sign(name).getAttribute("data-frame")).toMatch(/^(solid|double|dashed|dotted)$/);
    // Decoration: not read aloud, and a square.
    await expect(sign(ONE)).toHaveAttribute("aria-hidden", "true");
    const box = (await sign(ONE).boundingBox())!;
    expect(Math.abs(box.width - box.height)).toBeLessThan(1);
    // A page with a photo keeps the photo there, and shows no sign beside it.
    await expect(row(SHOT).getByTestId("card-thumb")).toBeVisible();
    await expect(row(SHOT).getByTestId("sign-square")).toHaveCount(0);
    // Save never sits on the sign, with or without a price line, and the whole row still opens the page.
    for (const name of [ONE, TWO, KITCHEN]) {
      const s = (await sign(name).boundingBox())!;
      const save = (await row(name).getByTestId("save-heart").boundingBox())!;
      expect(save.y, name).toBeGreaterThanOrEqual(s.y + s.height - 1);
      expect(save.height).toBeGreaterThanOrEqual(44);
    }
    expect(await noHorizontalOverflow(p)).toBe(true);
    if (!view.large) {
      const frame = await sign(TWO).getAttribute("data-frame");
      await sign(TWO).scrollIntoViewIfNeeded();
      const at = (await sign(TWO).boundingBox())!;
      await p.mouse.click(at.x + at.width / 2, at.y + at.height / 2); // a tap on the sign is a tap on the row
      await p.waitForURL((u) => u.pathname.startsWith("/p/"));
      await expect(p.getByTestId("sign-name")).toHaveText(TWO);
      await expect(p.getByTestId("sign")).toHaveAttribute("data-frame", frame!); // the same board, small and large
    }
    await context.close();
  }
});
