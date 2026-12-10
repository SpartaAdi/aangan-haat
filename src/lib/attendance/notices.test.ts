import { describe, expect, it } from "vitest";
import enMessages from "@messages/en.json";
import hiMessages from "@messages/hi.json";
import {
  allPresentChanges,
  canCancel,
  classOverToday,
  expectedOn,
  leaveCovers,
  leaveMaxTo,
  leaveValid,
  makeupOver,
  monthSummary,
  noticeButtons,
  noticeText,
  parentCanReason,
  type NoticeTemplates,
  type ParentRow,
} from "./notices";
import { indiaMinutes, indiaToday } from "./rules";

const KATHAK = { start: "16:30", end: "17:30" };
const m = (hm: string) => Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3));

describe("notice time windows (India time)", () => {
  it("Running late: from 2 h before start until the class ends", () => {
    expect(noticeButtons(KATHAK, true, m("14:29")).late).toBe(false);
    expect(noticeButtons(KATHAK, true, m("14:30")).late).toBe(true);
    expect(noticeButtons(KATHAK, true, m("17:29")).late).toBe(true);
    expect(noticeButtons(KATHAK, true, m("17:30")).late).toBe(false);
  });
  it("Absent today: any time until the class ends", () => {
    expect(noticeButtons(KATHAK, true, m("00:00")).absent).toBe(true);
    expect(noticeButtons(KATHAK, true, m("17:29")).absent).toBe(true);
    expect(noticeButtons(KATHAK, true, m("17:30")).absent).toBe(false);
  });
  it("neither shows on a day the child doesn't come", () => {
    expect(noticeButtons(KATHAK, false, m("15:00"))).toEqual({ late: false, absent: false });
  });
  it("an early class: 'late' opens at midnight, never the evening before", () => {
    expect(noticeButtons({ start: "07:00", end: "08:00" }, true, m("04:59")).late).toBe(false);
    expect(noticeButtons({ start: "07:00", end: "08:00" }, true, m("05:00")).late).toBe(true);
    expect(noticeButtons({ start: "01:00", end: "02:00" }, true, m("00:00")).late).toBe(true);
  });
  it("IST midnight edge: 23:59 IST and 00:00 IST are different India days", () => {
    // 18:29 UTC = 23:59 IST; 18:30 UTC = 00:00 IST next day.
    expect(indiaToday(new Date("2026-12-10T18:29:00Z"))).toBe("2026-12-10");
    expect(indiaToday(new Date("2026-12-10T18:30:00Z"))).toBe("2026-12-11");
    expect(indiaMinutes(new Date("2026-12-10T18:30:00Z"))).toBe(0);
  });
  it("expected today: own days, and not before joining", () => {
    expect(expectedOn([1, 3], "2026-12-01", "2026-12-07")).toBe(true); // Mon
    expect(expectedOn([1, 3], "2026-12-01", "2026-12-08")).toBe(false); // Tue
    expect(expectedOn([1, 3], "2026-12-08", "2026-12-07")).toBe(false);
  });
  it("cancel: late/absent until class end today; leave while a day is left", () => {
    const today = "2026-12-10";
    expect(canCancel({ kind: "absent", from: today, to: today }, KATHAK, today, m("17:29"), true)).toBe(true);
    expect(canCancel({ kind: "absent", from: today, to: today }, KATHAK, today, m("17:30"), true)).toBe(false);
    expect(canCancel({ kind: "late", from: "2026-12-09", to: "2026-12-09" }, KATHAK, today, m("10:00"), true)).toBe(false);
    expect(canCancel({ kind: "leave", from: "2026-12-01", to: today }, KATHAK, today, m("17:00"), true)).toBe(true);
    expect(canCancel({ kind: "leave", from: "2026-12-01", to: today }, KATHAK, today, m("23:00"), true)).toBe(false); // today's class passed
    expect(canCancel({ kind: "leave", from: "2026-12-01", to: "2026-12-09" }, KATHAK, today, m("09:00"), true)).toBe(false);
  });
  it("leave: today's class passed → only later days can be cancelled (not their day → today still counts)", () => {
    const today = "2026-12-10";
    const one = { kind: "leave" as const, from: today, to: today };
    expect(canCancel(one, KATHAK, today, m("17:29"), true)).toBe(true);
    expect(canCancel(one, KATHAK, today, m("17:30"), true)).toBe(false);
    expect(canCancel(one, KATHAK, today, m("17:30"), false)).toBe(true);
    expect(canCancel({ ...one, to: "2026-12-12" }, KATHAK, today, m("17:30"), true)).toBe(true);
  });
  it("class over today: only on the child's day, from the end time", () => {
    expect(classOverToday(KATHAK, true, m("17:29"))).toBe(false);
    expect(classOverToday(KATHAK, true, m("17:30"))).toBe(true);
    expect(classOverToday(KATHAK, false, m("23:00"))).toBe(false);
  });
});

describe("leave", () => {
  it("To ≤ From + 60 days; From today or later", () => {
    expect(leaveMaxTo("2026-12-10")).toBe("2027-02-08");
    expect(leaveValid("2026-12-10", "2027-02-08", "2026-12-10")).toBe(true);
    expect(leaveValid("2026-12-10", "2027-02-09", "2026-12-10")).toBe(false);
    expect(leaveValid("2026-12-09", "2026-12-12", "2026-12-10")).toBe(false);
    expect(leaveValid("2026-12-12", "2026-12-11", "2026-12-10")).toBe(false);
  });
  it("Covers N classes counts only the child's own days", () => {
    // 11 Dec 2026 = Fri … 17 Dec = Thu. Mon + Wed child: 14 (Mon), 16 (Wed) = 2.
    expect(leaveCovers([1, 3], "2026-12-11", "2026-12-17")).toBe(2);
    expect(leaveCovers([1, 2, 3, 4, 5, 6, 7], "2026-12-11", "2026-12-17")).toBe(7);
    expect(leaveCovers([6], "2026-12-14", "2026-12-18")).toBe(0);
    expect(leaveCovers([1], "2026-12-14", "2026-12-14")).toBe(1);
    expect(leaveCovers([1], "2026-12-15", "2026-12-14")).toBe(0);
  });
});

describe("All present with parents' notices", () => {
  it("absent / leave → Absent with the parent's reason; late → Present; marked rows untouched", () => {
    const out = allPresentChanges([
      { e: "a", status: null, notice: { id: "1", kind: "absent", reason: "sick" } },
      { e: "b", status: null, notice: { id: "2", kind: "leave", reason: null } },
      { e: "c", status: null, notice: { id: "3", kind: "late", reason: null } },
      { e: "d", status: null, notice: null },
      { e: "e", status: "present", notice: { id: "4", kind: "absent", reason: "travel" } },
    ]);
    expect(out).toEqual([
      { e: "a", s: "absent", r: "sick", b: "parent" },
      { e: "b", s: "absent", r: null },
      { e: "c", s: "present", r: null },
      { e: "d", s: "present", r: null },
    ]);
  });
});

describe("make-up seats that day", () => {
  it("expected + make-ups vs seats", () => {
    expect(makeupOver(9, 10)).toBe(false);
    expect(makeupOver(10, 10)).toBe(true);
    expect(makeupOver(12, 10)).toBe(true);
  });
});

describe("parent's month summary (marked days only)", () => {
  const row = (date: string, status: ParentRow["status"], extra: Partial<ParentRow> = {}): ParentRow => ({
    date, id: status ? `id-${date}` : null, status, reason: null, reason_by: null, makeup: false, leave: false, ...extra,
  });
  it("present of marked, not-marked apart, make-ups apart, last month ignored", () => {
    const rows = [
      row("2026-12-10", null),
      row("2026-12-09", "present"),
      row("2026-12-08", "absent"),
      row("2026-12-07", "present"),
      row("2026-12-06", "present", { makeup: true }),
      row("2026-12-05", null, { leave: true }),
      row("2026-11-30", "present"),
    ];
    expect(monthSummary(rows, "2026-12-10")).toEqual({ present: 2, marked: 3, unmarked: 2, makeups: 1 });
  });
  it("can add a reason only to an absence without a host reason, within 30 days", () => {
    expect(parentCanReason(row("2026-12-08", "absent"), "2026-12-10")).toBe(true);
    expect(parentCanReason(row("2026-12-08", "absent", { reason: "sick", reason_by: "parent" }), "2026-12-10")).toBe(true);
    expect(parentCanReason(row("2026-12-08", "absent", { reason: "sick", reason_by: "host" }), "2026-12-10")).toBe(false);
    expect(parentCanReason(row("2026-11-09", "absent"), "2026-12-10")).toBe(false);
    expect(parentCanReason(row("2026-11-10", "absent"), "2026-12-10")).toBe(true);
    expect(parentCanReason(row("2026-12-08", "present"), "2026-12-10")).toBe(false);
  });
});

describe("WhatsApp text to the host (EN / HI), never the reason", () => {
  const en = enMessages.parentClass.wa as NoticeTemplates;
  const hi = hiMessages.parentClass.wa as NoticeTemplates;
  const v = { host: "Priya Sharma", child: "Aarav", batch: "Kathak · Mon Wed · 4:30", parent: "Neha Gupta", fromText: "12 Dec", toText: "15 Dec" };
  it("English", () => {
    expect(noticeText(en, "late", v)).toBe("Namaste Priya, Aarav will be late for Kathak · Mon Wed · 4:30 today. — Neha");
    expect(noticeText(en, "absent", v)).toBe("Namaste Priya, Aarav won't come to Kathak · Mon Wed · 4:30 today. — Neha");
    expect(noticeText(en, "leave", v)).toBe("Namaste Priya, Aarav is on leave from 12 Dec to 15 Dec (Kathak · Mon Wed · 4:30). — Neha");
  });
  it("Hindi", () => {
    expect(noticeText(hi, "absent", v)).toContain("Aarav");
    expect(noticeText(hi, "absent", v)).toMatch(/[ऀ-ॿ]/);
    expect(noticeText(hi, "leave", v)).toContain("12 Dec");
  });
  it("no names → still a clean sentence", () => {
    expect(noticeText(en, "absent", { ...v, host: null, child: null, parent: null })).toBe("Namaste, my child won't come to Kathak · Mon Wed · 4:30 today.");
  });
  it("never contains a reason word", () => {
    for (const tpl of [en, hi]) {
      for (const k of ["late", "absent", "leave"] as const) {
        const s = noticeText(tpl, k, v).toLowerCase();
        for (const word of ["sick", "travel", "other", "बीमार", "बाहर गए"]) expect(s).not.toContain(word);
      }
    }
  });
});
