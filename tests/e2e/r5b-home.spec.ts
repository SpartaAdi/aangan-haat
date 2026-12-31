import { expect, test, type Page } from "@playwright/test";
import { fastSignIn } from "./fast-signin";
import { animationsDone, hasLocalSupabase, noHorizontalOverflow, returning, settled } from "./helpers";
import { sql, tag } from "./phone-helpers";
import { newBatch, newPage } from "./r2b-seed";

/**
 * R5b (Aditya, 31 Dec 2026): "Run something from home?" is no listing. One light violet strip, as wide as the list, below
 * the last listing and above "Need help?", on a phone and on a computer. Same words, same link, not for a host.
 * Other files' pages stand on Home too, so the test only counts on two pages of its own being there.
 */
test.skip(!hasLocalSupabase, "needs a local Supabase (.env.local)");

const box = async (p: Page, id: string, nth: "first" | "last" = "first") => {
  const b = await p.getByTestId(id)[nth]().boundingBox();
  expect(b, id).not.toBeNull();
  return b!;
};

async function stands(p: Page) {
  await settled(p);
  await animationsDone(p.locator("main"), { subtree: true });
  await expect(p.getByTestId("host-row")).toHaveCount(1);
  await expect(p.getByTestId("feed").getByTestId("host-row")).toHaveCount(0);
  const [feed, card, strip, help] = [await box(p, "feed"), await box(p, "feed-card", "last"), await box(p, "host-row"), await box(p, "need-help")];
  expect(strip.y, "not below the last listing").toBeGreaterThanOrEqual(card.y + card.height);
  expect(help.y, "not above Need help?").toBeGreaterThanOrEqual(strip.y + strip.height);
  expect(Math.abs(strip.x - feed.x), "doesn't start where the list starts").toBeLessThanOrEqual(1);
  expect(Math.abs(strip.width - feed.width), "not as wide as the list").toBeLessThanOrEqual(1);
  expect(strip.height).toBeGreaterThanOrEqual(44);
  // The light violet of the app (--color-brand-tint), not white like a card.
  const [colour, tint] = await p.getByTestId("host-row").evaluate((el) => {
    const probe = document.createElement("i");
    probe.style.backgroundColor = "var(--color-brand-tint)";
    document.body.append(probe);
    const t = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return [getComputedStyle(el).backgroundColor, t];
  });
  expect(colour).toBe(tint);
  expect(await noHorizontalOverflow(p)).toBe(true);
}

test("R5b-1 · Home: “Run something from home?” is one violet strip below the last listing, above Need help; phone, 320 px in Hindi, computer; not for a host", async ({ browser, baseURL }) => {
  test.setTimeout(90_000);
  const host = await fastSignIn(browser, baseURL!, "Meera", "Iyer", true);
  for (const n of ["one", "two"]) newBatch(newPage(host.id, "class", "dance", `Strip ${n} ${tag()}`), `Kathak ${tag()}`);
  sql(`update public.profile set roles = '{resident,host}', last_mode = 'resident' where id = '${host.id}'`);

  const guest = await browser.newContext();
  await returning(guest, baseURL!);
  const p = await guest.newPage();
  await p.goto("/");
  await expect(p.getByTestId("host-row")).toHaveText("Run something from home?Make your page. Free.");
  await stands(p);
  await p.setViewportSize({ width: 1280, height: 860 });
  await stands(p);
  // A category, and a filter that finds nothing: the strip stays, below what is shown.
  await p.goto("/?c=learn");
  await stands(p);
  await p.goto("/?c=food&price=free");
  await expect(p.getByTestId("host-row")).toHaveCount(1);

  await guest.addCookies([{ name: "NEXT_LOCALE", value: "hi", url: baseURL! }, { name: "aangan_text", value: "large", url: baseURL! }]);
  await p.setViewportSize({ width: 320, height: 640 });
  await p.goto("/");
  await expect(p.getByTestId("host-row")).toContainText("घर से कुछ चलाते हैं?");
  await stands(p);
  await p.getByTestId("host-row").click();
  await p.waitForURL("**/onboarding/host?s=1");
  await guest.close();

  await host.page.goto("/?c=learn");
  await expect(host.page.getByTestId("feed-card").first()).toBeVisible();
  await expect(host.page.getByTestId("host-row")).toHaveCount(0);
  await host.context.close();
});
