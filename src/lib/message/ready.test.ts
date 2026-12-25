import { createTranslator } from "next-intl";
import { describe, expect, it } from "vitest";
import { newTimesFrom, timeOnDate } from "@/lib/roster/format";
import en from "../../../messages/en.json";
import hi from "../../../messages/hi.json";
import { oldDates } from "./old-dates";
import { nextMonday, readyText } from "./ready";

const t = createTranslator({ locale: "en", messages: en, namespace: "message" });
const th = createTranslator({ locale: "hi", messages: hi, namespace: "message" });
const f = { batch: "Evening", page: "Priya's Kathak" };

describe("ready messages", () => {
  it("say the day, the new and the usual time, and the page", () => {
    expect(readyText(t, "en", "day", { ...f, date: "2026-12-29", time: ["18:00", "19:00"], usual: ["17:00", "18:00"] })).toBe("Hello! Evening on Tue, 29 Dec will be at 6–7 PM (usually 5–6 PM). See you then! — Priya's Kathak");
    expect(readyText(t, "en", "day", { ...f, date: "2026-12-29", time: ["17:00", "18:00"], usual: ["17:00", "18:00"] })).toContain("back at the usual time");
    expect(readyText(t, "en", "no", { ...f, date: "2026-12-29", usual: ["17:00", "18:00"], still: ["18:00", "19:00"] })).toContain("The 6–7 PM class is still on");
  });
  it("every week: from which date, and never empty", () => {
    const v = { ...f, from: "2026-12-28", when: "Tue, Fri · 6–7 PM" };
    expect(readyText(t, "en", "week", v)).toBe("Hello! New time for Evening from Mon, 28 Dec: Tue, Fri · 6–7 PM. Until then it stays as it is. — Priya's Kathak");
    expect(readyText(th, "hi", "week", v)).toContain("से Evening का नया समय");
    expect(readyText(t, "en", "week", { ...v, stays: true })).not.toContain("28 Dec");
  });
  it("one holiday day, several, and the whole page", () => {
    expect(readyText(t, "en", "hol", { ...f, from: "2026-12-29", to: "2026-12-29" })).toContain("No class on Tue, 29 Dec");
    expect(readyText(t, "en", "hol", { ...f, from: "2026-12-29", to: "2027-01-02" })).toContain("No Evening from Tue, 29 Dec to Sat, 2 Jan");
    expect(readyText(t, "en", "hol", { ...f, all: true, from: "2026-12-29", to: "2027-01-02" })).toContain("No classes from");
  });
});

describe("every week starts next Monday", () => {
  it("from any day of the week", () => {
    expect(["2026-12-21", "2026-12-25", "2026-12-27", "2026-12-28"].map(nextMonday)).toEqual(["2026-12-28", "2026-12-28", "2026-12-28", "2027-01-04"]);
  });
  it("this week keeps its time", () => {
    const b = { start_time: "18:00", end_time: "19:00", day_times: null, times_before: { until: "2026-12-28", days: { "5": ["17:00", "18:00"] as [string, string] } } };
    expect([timeOnDate("2026-12-25", b), timeOnDate("2026-12-22", b), timeOnDate("2027-01-01", b)]).toEqual([["17:00", "18:00"], ["18:00", "19:00"], ["18:00", "19:00"]]);
    expect([newTimesFrom(b, "2026-12-27"), newTimesFrom(b, "2026-12-28")]).toEqual(["2026-12-28", null]);
  });
});

describe("★8 old dates in the last message", () => {
  const old = (s: string, sent = "2026-12-16") => oldDates(s, sent, "2026-12-25").map((x) => x.date);
  it("reads the ways people write a date", () => {
    for (const s of ["White dupattas for Sat, 19 Dec please", "19th December", "Dec 19", "19/12", "19-12-2026", "19.12.26", "शनि, 19 दिस॰ को", "19 दिसंबर"]) expect(old(s), s).toEqual(["2026-12-19"]);
  });
  it("leaves a date to come, a time and an amount alone", () => {
    for (const s of ["See you on 2 Jan", "5:30 PM", "₹1,500 by 30 Dec", "10-12 AM", "at 5-6", "Flat 19", "may 1500 people come", "Bring 2 marbles", "25 Dec", "you may 5 pm"]) expect(old(s), s).toEqual([]);
  });
  it("over the new year", () => {
    expect(oldDates("Back on 3 Jan", "2026-12-28", "2027-01-05")).toEqual([{ date: "2027-01-03", said: "3 Jan" }]);
    expect(oldDates("31 Feb and 32 Dec", "2026-12-28", "2027-01-05")).toEqual([]);
  });
});
