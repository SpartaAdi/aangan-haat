import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { SCREENS_COOKIE, tidyScreens } from "./saved-screens";

const KEEP = ["serwist-precache-v2-https://aanganhaat.com/", "aangan-old-files", "google-fonts-webfonts", "static-font-assets", "static-image-assets", "next-static-js-assets", "next-image", "static-js-assets", "static-style-assets"];
const GO = ["pages", "pages-rsc", "pages-rsc-prefetch", "others", "apis", "next-data", "static-data-assets", "cross-origin", "something-new"];
let names: Set<string>;
const mark = () => (document.cookie = `${SCREENS_COOKIE}=1; path=/`);

beforeEach(() => {
  names = new Set([...KEEP, ...GO]);
  vi.stubGlobal("caches", { keys: async () => [...names], delete: async (n: string) => names.delete(n) });
});
afterEach(() => {
  vi.unstubAllGlobals();
  document.cookie = `${SCREENS_COOKIE}=; max-age=0; path=/`;
});

it("without the mark nothing goes: the same person keeps the screens for a weak signal", async () => {
  await tidyScreens();
  expect(names.size).toBe(KEEP.length + GO.length);
});

it("after a sign-out or a sign-in every saved screen goes, the app's own files stay, and it happens once", async () => {
  mark();
  await tidyScreens();
  expect([...names].sort()).toEqual([...KEEP].sort());
  expect(document.cookie).not.toContain(SCREENS_COOKIE);
  names.add("pages");
  await tidyScreens();
  expect([...names], "the next person's own copies stay").toContain("pages");
});

it("a phone that can't delete now keeps the mark and tries again on the next screen", async () => {
  mark();
  vi.stubGlobal("caches", { keys: async () => { throw new Error("busy"); }, delete: async () => false });
  await expect(tidyScreens()).rejects.toThrow("busy");
  expect(document.cookie).toContain(`${SCREENS_COOKIE}=1`);
});

it("a browser without saved copies only clears the mark", async () => {
  mark();
  vi.stubGlobal("caches", undefined);
  await tidyScreens();
  expect(document.cookie).not.toContain(SCREENS_COOKIE);
});
