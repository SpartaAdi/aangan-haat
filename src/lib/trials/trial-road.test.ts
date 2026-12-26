import { beforeEach, describe, expect, it, vi } from "vitest";
import { HOST_KEY, afterSignInStep, localAnswers } from "../onboarding/local";
import { wordFor } from "./from";
import { bindTrial, forgetTrial, goesByItself, keepTrial, keptTrial, peekTrial, sendNow, SEND_MS, takeTrial, tidyTrial, TRIAL_OVER_COOKIE, type Kept } from "./kept";
import { trialRoad, trialWay } from "./road";

const KEY = "aangan.trial.v1";
const DAY = 86_400_000;
const kept = (o: Partial<Kept> = {}): Kept => ({
  at: Date.now(),
  code: "reahv6",
  to: "/p/reahv6/meeras-kathak",
  page: "Meera's Kathak",
  host: "Meera",
  batch: "c2f4c721-df9a-45c8-a9f8-a4a4f5e565cc",
  batchName: "Beginners",
  date: "2026-12-28",
  start: "17:00",
  end: "18:00",
  child: { name: "Kiara", band: "5-7" },
  tick: "en",
  from: "link",
  ...o,
});
const over = (on: boolean) => (document.cookie = `${TRIAL_OVER_COOKIE}=${on ? "1; path=/" : "; path=/; max-age=0"}`);

beforeEach(() => {
  vi.useRealTimers();
  window.localStorage.clear();
  over(false);
});

describe("the way from a host's page through sign-in and back", () => {
  it("knows only a host's page with ?trial=1 or ?trial=send", () => {
    expect(trialRoad("/p/reahv6/meeras-kathak?trial=send")).toEqual({ code: "reahv6", page: "/p/reahv6/meeras-kathak", waits: true });
    expect(trialRoad("/p/reahv6?trial=1")).toEqual({ code: "reahv6", page: "/p/reahv6", waits: false });
    for (const bad of ["/p/reahv6", "/p/reahv6?trial=2", "//evil.com/p/reahv6?trial=1", "/p/reahv6?trial=1&child=Kiara", "/saved", null, 3]) expect(trialRoad(bad), String(bad)).toBeNull();
  });
  it("a visitor signs in, an account adds what is missing", () => {
    expect(trialWay("/p/reahv6/x", "send", false)).toBe("/signin?next=%2Fp%2Freahv6%2Fx%3Ftrial%3Dsend");
    expect(trialWay("/p/reahv6/x", "1", true)).toBe("/trial/mobile?next=%2Fp%2Freahv6%2Fx%3Ftrial%3D1");
  });
});

describe("a trial request waits on this phone, and is gone when it should be", () => {
  it("never travels with the answers that sign-in sends", () => {
    keepTrial(kept());
    expect(JSON.stringify(localAnswers())).not.toContain("Kiara");
  });
  it("is gone after one day, also when nobody opens the page again", () => {
    keepTrial(kept({ at: Date.now() - DAY + 1000 }));
    expect(peekTrial()?.child?.name).toBe("Kiara");
    keepTrial(kept({ at: Date.now() - DAY - 1000 }));
    expect(peekTrial()).toBeNull();
    tidyTrial();
    expect(window.localStorage.getItem(KEY)).toBeNull();
  });
  it("Agree and send request starts the half hour again, never the day", () => {
    const now = Date.now();
    vi.useFakeTimers({ now });
    keepTrial(kept({ at: now - DAY + 60_000 }));
    sendNow();
    expect(goesByItself(peekTrial())).toBe(true);
    vi.setSystemTime(now + 61_000);
    expect(keptTrial()).toBeNull();
  });
  it("is gone on Cancel and at sign-out: the server's word is enough", () => {
    keepTrial(kept());
    over(true);
    expect(peekTrial()).toBeNull();
    tidyTrial();
    expect(window.localStorage.getItem(KEY)).toBeNull();
    expect(document.cookie).not.toContain(TRIAL_OVER_COOKIE);
    keepTrial(kept()); // and a new one afterwards holds
    expect(peekTrial()).not.toBeNull();
  });
  it("broken or strange contents count as nothing", () => {
    for (const bad of ["{", "null", "[]", JSON.stringify({ ...kept(), to: "https://evil.com" }), JSON.stringify({ ...kept(), child: { name: "Kiara Sharma 98765", band: "5-7" } }), JSON.stringify({ ...kept(), date: "soon" })]) {
      window.localStorage.setItem(KEY, bad);
      expect(peekTrial(), bad).toBeNull();
    }
  });
  it("holds without storage while the app is open", () => {
    const set = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("full");
    });
    keepTrial(kept());
    set.mockRestore();
    expect(peekTrial()?.child?.name).toBe("Kiara");
    forgetTrial();
    expect(peekTrial()).toBeNull();
  });
});

describe("whose request it is", () => {
  it("a visitor finds what they typed", () => {
    keepTrial(kept());
    expect(takeTrial("reahv6", null, false)?.child?.name).toBe("Kiara");
  });
  it("straight from this trial's sign-in it becomes that account's, and stays theirs", () => {
    keepTrial(kept());
    expect(takeTrial("reahv6", "aaa", true)?.who).toBeUndefined();
    expect(takeTrial("reahv6", "aaa", false)?.child?.name).toBe("Kiara");
    expect(takeTrial("reahv6", "bbb", true)).toBeNull();
    expect(window.localStorage.getItem(KEY)).toBeNull();
  });
  it("someone who signed in some other way never gets it, and it is deleted", () => {
    keepTrial(kept());
    expect(takeTrial("reahv6", "bbb", false)).toBeNull();
    expect(window.localStorage.getItem(KEY)).toBeNull();
  });
  it("tied on the name screen: a person who stops there finds it again, the next one doesn't", () => {
    keepTrial(kept());
    bindTrial("reahv6", "aaa");
    bindTrial("reahv6", "bbb"); // too late
    expect(peekTrial()?.who).toBe("aaa");
    expect(takeTrial("reahv6", null, false), "nobody is signed in now").toBeNull();
    keepTrial(kept());
    bindTrial("reahv6", "aaa");
    expect(takeTrial("reahv6", "bbb", false)).toBeNull();
  });
  it("another host's page doesn't show it", () => {
    keepTrial(kept({ who: "aaa" }));
    expect(takeTrial("fyeh9u", "aaa", false)).toBeNull();
    expect(peekTrial(), "it still waits on its own page").not.toBeNull();
  });
  it("sign-in's last step keeps it only on this trial's own road", () => {
    keepTrial(kept());
    for (const to of [undefined, "/signin/name", "/signin/mobile"]) afterSignInStep(to);
    afterSignInStep("/p/reahv6/meeras-kathak?trial=send");
    expect(peekTrial()).not.toBeNull();
    for (const to of ["/", "/saved?add=x", "/p/reahv6/meeras-kathak", "/p/reahv6/meeras-kathak?trial=1", "/p/fyeh9u?trial=send"]) {
      keepTrial(kept());
      afterSignInStep(to);
      expect(peekTrial(), to).toBeNull();
    }
    expect(window.localStorage.getItem(HOST_KEY)).toBeNull();
  });
});

describe("goes out by itself for half an hour, and only with the tick", () => {
  it.each([
    ["just now", {}, true],
    ["29 minutes", { at: Date.now() - SEND_MS + 60_000 }, true],
    ["31 minutes", { at: Date.now() - SEND_MS - 60_000 }, false],
    ["no tick", { tick: null }, false],
    ["an adult's own trial needs none", { child: null, tick: null }, true],
  ] as const)("%s", (_, o, yes) => expect(goesByItself(kept(o as Partial<Kept>))).toBe(yes));
});

describe("trial_requested: where the page was opened from, three words and never a guess", () => {
  const o = { s: null, before: null, referrer: "", origin: "https://aanganhaat.com" };
  it.each([
    ["the app's own link", { ...o, s: "wa" }, "link"],
    ["the poster", { ...o, s: "qr" }, "link"],
    ["another website", { ...o, referrer: "https://www.google.com/" }, "link"],
    ["Home", { ...o, before: "/" }, "app"],
    ["Search", { ...o, before: "/search" }, "app"],
    ["Saved", { ...o, before: "/saved" }, "app"],
    ["Home, loaded anew", { ...o, referrer: "https://aanganhaat.com/" }, "app"],
    ["an address typed by hand", o, "unknown"],
    ["My activities", { ...o, before: "/activities" }, "unknown"],
    ["a strange ?s", { ...o, s: "mail" }, "unknown"],
    ["back from signing in, known before", { ...o, before: "/signin/name", known: "link" as const }, "link"],
    ["back from signing in, not known", { ...o, before: "/signin/name" }, "unknown"],
  ])("%s", (_, given, word) => expect(wordFor(given)).toBe(word));
});
