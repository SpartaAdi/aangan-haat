import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { forgetOpened, openedToday, rememberOpened, SIGNED_OUT_COOKIE, tidyOpened } from "./opened";

/** ★ R2b-a: for which parents WhatsApp was opened today. The clock is the test's own. */
const FEE = "7b0f5b3e-0000-4000-8000-000000000001";
const ABSENT = "7b0f5b3e-0000-4000-8000-000000000002.2026-12-28.7b0f5b3e-0000-4000-8000-000000000003";
const at = (iso: string) => vi.setSystemTime(new Date(iso));
const stored = () => Object.keys(localStorage).map((k) => `${k}=${localStorage.getItem(k)}`);

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  document.cookie = `${SIGNED_OUT_COOKIE}=; max-age=0; path=/`;
  at("2026-12-28T10:00:00+05:30");
});
afterEach(() => vi.useRealTimers());

describe("opened today (R2b)", () => {
  it("keeps ids only, and a new visit on the same day still knows them", () => {
    rememberOpened(FEE);
    rememberOpened(FEE);
    rememberOpened(ABSENT);
    tidyOpened();
    expect(openedToday()).toEqual([FEE, ABSENT]);
    expect(stored()).toEqual([`aangan.opened=${JSON.stringify({ day: "2026-12-28", ids: [FEE, ABSENT] })}`]);
  });

  it("until midnight in India, then it counts as nothing and the next screen deletes it", () => {
    rememberOpened(FEE);
    at("2026-12-28T23:59:00+05:30");
    expect(openedToday()).toEqual([FEE]);
    at("2026-12-29T00:01:00+05:30");
    expect(openedToday()).toEqual([]);
    tidyOpened();
    expect(stored()).toEqual([]);
  });

  it("a sign-out empties it, and the mark for it is gone after one screen", () => {
    rememberOpened(FEE);
    document.cookie = `${SIGNED_OUT_COOKIE}=1; path=/`;
    tidyOpened();
    expect(stored()).toEqual([]);
    expect(document.cookie).not.toContain(SIGNED_OUT_COOKIE);
    rememberOpened(FEE);
    tidyOpened();
    expect(openedToday(), "the next account's own list stays").toEqual([FEE]);
  });

  it("deletes what older versions left behind, and nothing else", () => {
    localStorage.setItem("aangan.told.batch.2026-11-02", '["x"]');
    localStorage.setItem("aangan.told.slot", '["y"]');
    localStorage.setItem("aangan.recent", "tiffin");
    tidyOpened();
    expect(stored()).toEqual(["aangan.recent=tiffin"]);
  });

  it("start again: only the ones named", () => {
    rememberOpened(FEE);
    rememberOpened(ABSENT);
    forgetOpened([FEE]);
    expect(openedToday()).toEqual([ABSENT]);
  });

  it("text that isn't ours reads as nothing", () => {
    for (const x of ["", "null", "[]", "{}", '{"day":"2026-12-28","ids":"x"}', "no"]) expect(openedToday(x)).toEqual([]);
  });
});
