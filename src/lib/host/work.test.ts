import { describe, expect, it } from "vitest";
import { pageDoor, sideDoors, tabWordChanged, workLists, workTab, type WorkPage } from "./work";

const p = (id: string, type: WorkPage["type"], x: Partial<WorkPage> = {}): WorkPage => ({ id, type, name: `Page ${id}`, closed_at: null, created_at: "2026-12-01T06:00:00Z", ...x });

describe("R2a · the second tab carries the word for what the host runs", () => {
  it("Students, Orders, Jobs; People for two kinds of work", () => {
    expect(workTab([p("a", "class")])).toEqual({ word: "students", href: "/host/students" });
    expect(workTab([p("a", "class"), p("b", "class")])?.word).toBe("students");
    expect(workTab([p("a", "food")])).toEqual({ word: "orders", href: "/host/food/orders" });
    expect(workTab([p("a", "made")])).toEqual({ word: "orders", href: "/host/catalog/jobs" });
    expect(workTab([p("a", "service")])).toEqual({ word: "jobs", href: "/host/catalog/jobs" });
    expect(workTab([p("a", "food"), p("b", "made")])?.word).toBe("orders");
    expect(workTab([p("a", "food"), p("b", "class")])).toEqual({ word: "people", href: "/host/students" });
    expect(workTab([p("a", "class"), p("b", "service")])?.word).toBe("people");
    expect(workTab([p("a", "food"), p("b", "service")])?.word).toBe("people");
    expect(workTab([p("a", "food"), p("b", "food")]), "two kitchens: the one in use").toEqual({ word: "orders", href: "/host/food/orders" });
  });
  it("closed pages and event pages don't count; events only = no second tab", () => {
    expect(workTab([p("a", "event")])).toBeNull();
    expect(workTab([p("a", "class"), p("b", "event")])?.word).toBe("students");
    expect(workTab([p("a", "class"), p("b", "food", { closed_at: "2026-12-02T00:00:00Z" })])?.word).toBe("students");
    expect(workTab([])).toBeNull();
  });
  it("all students in one list; every other page has its own", () => {
    const lists = workLists([p("f", "food", { created_at: "2026-12-03T00:00:00Z" }), p("c", "class"), p("d", "class")]);
    expect(lists.map((l) => [l.word, l.page, l.href])).toEqual([["students", null, "/host/students"], ["orders", "f", "/host/food/orders"]]);
  });
  it("two pages of the same kind: the door chooses the page first", () => {
    const pages = [p("s", "service"), p("m", "made"), p("f", "food")];
    expect(pageDoor(pages, pages[1]!, "work")).toBe("/host/go/page/m?to=work");
    expect(pageDoor(pages, pages[2]!, "work")).toBe("/host/food/orders");
    expect(pageDoor([pages[0]!, { ...pages[1]!, closed_at: "2026-12-02T00:00:00Z" }], pages[0]!, "message")).toBe("/host/catalog/share");
  });
  it("R2b: Fees and payments is one screen, opened on the page's own chip; Message has a door per page", () => {
    const pages = [p("f", "food"), p("c", "class"), p("s", "service"), p("e", "event")];
    for (const x of pages.slice(0, 3)) expect(pageDoor(pages, x, "pay")).toBe(`/host/fees?p=${x.id}`);
    expect(sideDoors(pages).map((d) => [d.word, d.page, d.href])).toEqual([["parents", "c", "/host/message"], ["menu", "f", "/host/food/message"], ["share", "s", "/host/catalog/share"]]);
  });
  it("says that the word changed only on the day it does (India time)", () => {
    const old = p("a", "class");
    const fresh = p("b", "food", { created_at: "2026-12-24T19:00:00Z" }); // 25 Dec, 00:30 in India
    expect(tabWordChanged([old, fresh], "2026-12-25")).toBe(true);
    expect(tabWordChanged([old, fresh], "2026-12-24")).toBe(false);
    expect(tabWordChanged([old, fresh], "2026-12-26")).toBe(false);
    expect(tabWordChanged([p("a", "class", { created_at: "2026-12-25T05:00:00Z" }), p("b", "food", { created_at: "2026-12-25T06:00:00Z" })], "2026-12-25")).toBe(false); // both new: nothing changed for her
    expect(tabWordChanged([old, p("b", "class", { created_at: "2026-12-25T06:00:00Z" })], "2026-12-25")).toBe(false);
  });
});
