import { expect, type Locator, type Page } from "@playwright/test";
import { AFTER_UNDO_MS, REST_MS } from "../../src/components/aangan/tools/when-quiet";
import type { Tool } from "../../src/lib/host/tools";
import { settled } from "./helpers";
import { sql } from "./phone-helpers";

/**
 * R4b · an extra tool of one host On or Off, straight in the LOCAL database, as after a tap on its switch: `host_extra`
 * holds the choice (after the first read of a host's tools the old tables only mirror it). For a tool behind an admin
 * switch use `host_tool`, as before.
 */
export const extraTool = (profile: string, tool: Exclude<Tool, "levels_badges" | "families_campaigns" | "events">, on: boolean) =>
  sql(`insert into public.host_extra (profile_id, tool, is_on, on_at, opened_at, used_at) values ('${profile}', '${tool}', ${on}, now(), now(), now())
       on conflict (profile_id, tool) do update set is_on = ${on}, on_at = now(), opened_at = now(), quiet_until = null, no_count = 0`);
export const extraOn = (profile: string, tool: Tool) => sql(`select coalesce(is_on::text, 'null') from public.host_extra where profile_id = '${profile}' and tool = '${tool}'`);

/** A new visit: nothing has asked anything on this phone yet (src/lib/prompts/queue.ts, one question per visit). */
export const newVisit = (page: Page) => page.evaluate(() => localStorage.removeItem("aangan.prompts.v1"));

/**
 * A tool behind Aangan's own switch, with that switch Off: not on the Extra tools screen, not in the data that screen
 * sends, and not in the database's own answer, even when the host's choice is On. (The app's word list, the same for
 * everybody, holds the names of all its screens; it says nothing about this host.)
 */
export async function neverNamed(page: Page, who: string, tool: "levels_badges" | "families_campaigns" | "events", words: string) {
  const html = await (await page.goto("/host/more/tools"))!.text();
  const sent = (t: string) => new RegExp(`tool\\\\*":\\\\*"${t}`).test(html);
  expect(sent("waitlist"), "the check itself finds a tool that is there").toBe(true);
  expect(sent(tool)).toBe(false);
  await expect(page.getByTestId("tool-waitlist")).toBeVisible();
  await expect(page.getByTestId(`tool-${tool}`)).toHaveCount(0);
  await expect(page.locator("body")).not.toContainText(words);
  const keys = sql(`set role authenticated; select set_config('request.jwt.claims', '{"sub":"${who}","role":"authenticated"}', false); select string_agg(k, ',') from jsonb_object_keys(public.host_extras()) k`).split("\n").at(-1)!.split(",");
  expect(keys).toContain("waitlist");
  expect(keys).not.toContain(tool);
}

/**
 * ★ R4b-b · After Mark attendance the reminder waits until "2 marked present · Undo" has gone (5 seconds), and then a
 * moment more (AFTER_UNDO_MS). Whoever proves that it stays away must first wait that long, or the check sees nothing.
 */
export async function undoIsGone(page: Page, /** F4: on Mark attendance the one Undo stays; only the time is waited there. */ undoStays = false) {
  await page.mouse.move(2, 2); // A pointer resting on the message stops its clock; a finger doesn't rest there.
  await page.evaluate(() => void delete (window as unknown as { quietSince?: number }).quietSince);
  await page.waitForFunction(
    ([quiet, line]) => {
      const w = window as unknown as { quietSince?: number };
      if (document.querySelector(line)) w.quietSince = undefined; // a new line: count again
      else w.quietSince ??= performance.now();
      return w.quietSince !== undefined && performance.now() - w.quietSince > quiet;
    },
    [REST_MS + AFTER_UNDO_MS + 300, undoStays ? "[data-sonner-toast]" : "[data-sonner-toast], [data-undo]"] as const, // F4: no Undo line on Today any more; the question rests as long as it used to stay
    { timeout: 20_000 },
  );
}

/** Waits until the screen has been drawn `n` more times. */
export const frames = (page: Page, n: number) =>
  page.evaluate(
    (count) =>
      new Promise<void>((done) => {
        let left = count;
        const frame = () => (--left ? requestAnimationFrame(frame) : done());
        requestAnimationFrame(frame);
      }),
    n,
  );

/**
 * An offer or the reminder does NOT come. Its code loads after the screen is up, and only when there is a reason, so one
 * look right after loading proves nothing (28 Dec 2026: the check stayed green with the fault built in). Five looks,
 * counted in drawn frames: a slow machine draws slower and so looks later.
 */
export async function staysAway(what: Locator, why?: string) {
  const page = what.page();
  await settled(page);
  for (let look = 0; look < 5; look++) {
    await frames(page, 18);
    await expect(what, why).toHaveCount(0);
  }
}
