import { describe, expect, it } from "vitest";
import en from "../../../messages/en.json";
import hi from "../../../messages/hi.json";
import { CANONICAL_PUSH_ORIGIN, pushMode, pushOrigin, vapidPublicKey } from "./config";
import { attendanceAlert, clip, messageAlert, noticeAlert, testAlert, trialChangeAlert, type AlertTexts } from "./texts";

const env = (o: Record<string, string>) => o as unknown as NodeJS.ProcessEnv;
const KEY = "B" + "a".repeat(86);

describe("push config — origin guard and mode (S8)", () => {
  it("Production sends only to the canonical address; a preview only to its own branch address", () => {
    expect(pushOrigin(env({ VERCEL_ENV: "production", VERCEL_PROJECT_PRODUCTION_URL: "aanganhaat.com" }))).toBe(CANONICAL_PUSH_ORIGIN);
    const preview = pushOrigin(env({ VERCEL_ENV: "preview", VERCEL_BRANCH_URL: "aangan-haat-git-seg-s8-x.vercel.app" }));
    expect(preview).toBe("https://aangan-haat-git-seg-s8-x.vercel.app");
    expect(preview).not.toBe(CANONICAL_PUSH_ORIGIN);
  });
  it("is off without keys, fake in tests, real with keys, and PUSH_ALERTS=off switches it off", () => {
    expect(pushMode(env({}))).toBe("off");
    expect(pushMode(env({ NEXT_PUBLIC_VAPID_PUBLIC_KEY: KEY, VAPID_PRIVATE_KEY: "p".repeat(43) }))).toBe("real");
    expect(pushMode(env({ NEXT_PUBLIC_VAPID_PUBLIC_KEY: KEY, VAPID_PRIVATE_KEY: "p".repeat(43), PUSH_ALERTS: "off" }))).toBe("off");
    expect(vapidPublicKey(env({ NEXT_PUBLIC_VAPID_PUBLIC_KEY: "short" }))).toBeNull();
  });
});

describe("push texts — lock screen shows first name, class and time only (S8)", () => {
  for (const [lang, m] of [["en", en], ["hi", hi]] as const) {
    const texts = m.push as unknown as AlertTexts;
    it(`${lang}: present, absent and notice lines`, () => {
      const p = attendanceAlert(texts, { kind: "present", enrollment: "e1", date: "2026-12-11", child: "Aarav", className: "Kathak", markedAt: "2026-12-11T11:00:00Z" });
      expect(p.body).toContain("Aarav");
      expect(p.body).toContain("Kathak");
      expect(p.tag).toBe("att-e1-2026-12-11");
      expect(p.url).toBe("/activities/e1");
      expect(p.body).toContain("4:30");
      const a = attendanceAlert(texts, { kind: "absent", enrollment: "e1", date: "2026-12-11", child: "Aarav", className: "Kathak", markedAt: "2026-12-11T11:05:00Z" });
      expect(a.tag).toBe(p.tag);
      expect(a.body).not.toBe(p.body);
      const n = noticeAlert(texts, { notice: "n1", kind: "absent", child: "Aarav", className: "Kathak" });
      expect(n.body).toContain("Aarav");
      expect(n.url).toBe("/host/today");
      for (const body of [p.body, a.body, n.body]) {
        expect(body).not.toMatch(/[AB]\d{1,2}-\d{2,4}|₹|\d{10}/);
      }
    });
  }
  it("message alerts carry at most 120 characters", () => {
    const long = "x".repeat(400);
    expect(clip(long, 120).length).toBeLessThanOrEqual(120);
    expect(messageAlert(en.push as unknown as AlertTexts, { message: "m1", enrollment: "e1", body: long }).body.length).toBeLessThanOrEqual(120);
    expect(clip("short", 120)).toBe("short");
  });
});

describe("S13g1 · a trial's class changed: the class, the day and what changed, nothing about anyone", () => {
  it.each([
    ["off", "Your trial class is cancelled · Kathak · Thu, 24 Dec", "आपकी ट्रायल क्लास कैंसल है · Kathak · Thu, 24 Dec"],
    ["time", "New time for your trial · Kathak · Thu, 24 Dec", "आपके ट्रायल का नया समय · Kathak · Thu, 24 Dec"],
    ["back", "Your trial class is back on · Kathak · Thu, 24 Dec", "आपकी ट्रायल क्लास अब होगी · Kathak · Thu, 24 Dec"],
  ] as const)("%s", (kind, inEnglish, inHindi) => {
    const a = { trial: "t1", kind, className: "Kathak", when: "Thu, 24 Dec" };
    expect(trialChangeAlert(en.push, a)).toEqual({ title: "Aangan", body: inEnglish, tag: "trialday-t1", url: "/activities" });
    expect(trialChangeAlert(hi.push, a).body).toBe(inHindi);
  });
});

describe("S10c-6 · test alert — fixed words, nothing about anyone", () => {
  it.each([
    ["en", en.push],
    ["hi", hi.push],
  ] as const)("%s: fixed title + body, no placeholders, opens Phone alerts", (_l, p) => {
    const a = testAlert(p);
    expect(a.title).toBe(p.testTitle);
    expect(a.body).toBe(p.testBody);
    expect(`${a.title} ${a.body}`).not.toMatch(/[{}]|\d{3,}|[A-B]\d+-\d+/);
    expect(a.url).toBe("/profile/alerts");
    expect(a.tag).toBe("aangan-test");
  });
});
