import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import en from "../../../messages/en.json";
import hi from "../../../messages/hi.json";
import {
  ageBands,
  applyView,
  bucketOf,
  bucketsWithPages,
  lowestFee,
  matchesFilters,
  nextClass,
  orderFeed,
  parseFilters,
  parseView,
  viewHref,
  waitingTimes,
  type LiveBatch,
  type LiveCard,
} from "./feed";
import { DEMAND_TERMS, SYNONYMS, expandQuery, normalize, termOf } from "./synonyms";

const labels = [en, hi].flatMap((m) => Object.entries(m.hostCategories).map(([key, label]) => ({ key, label })));

const batch = (o: Partial<LiveBatch> = {}): LiveBatch => ({
  days: [1, 3], start: "16:30", end: "17:30", day_times: null, age_band: "5-7", fee: 1500, cycle: "monthly", seats_left: 4, full: false, ...o,
});
const card = (o: Partial<LiveCard> = {}): LiveCard => ({
  id: "x", code: "abcdef", name: "Kathak", type: "class", category: "dance", category_other: null, location_kind: "tower", tower: "B2",
  host_first_name: "Priya", audience: ["5-7"], photo: null, published_at: "2026-12-10T10:00:00Z", batches: [batch()], ...o,
});

describe("synonyms", () => {
  it("normalises case, Latin accents, nukta and chandrabindu; keeps Hindi vowel signs", () => {
    expect(normalize("  Café  ART! ")).toBe("cafe art");
    expect(normalize("मेहँदी")).toBe(normalize("मेहंदी"));
    expect(normalize("ज़ुम्बा")).toBe(normalize("जुम्बा"));
    expect(normalize("तैराकी")).toBe("तैराकी");
  });
  it("has about 30 entries, every word unique to one entry", () => {
    expect(DEMAND_TERMS.length).toBeGreaterThanOrEqual(28);
    const seen = new Map<string, string>();
    for (const k of DEMAND_TERMS) for (const w of SYNONYMS[k].words) {
      expect(seen.get(normalize(w)), `${w} in ${k} and ${seen.get(normalize(w))}`).toBeUndefined();
      seen.set(normalize(w), k);
    }
  });
  it("demand terms: EN, Hinglish and Hindi; the longest match wins; unknown → null", () => {
    expect(termOf("Swimming for 6 year old")).toBe("swimming");
    expect(termOf("swim coach please")).toBe("swimming");
    expect(termOf("तैराकी सिखाने वाला")).toBe("swimming");
    expect(termOf("Evening yoga for adults")).toBe("yoga");
    expect(termOf("Sunday tiffin")).toBe("tiffin");
    expect(termOf("Kurta stitching")).toBe("tailoring");
    expect(termOf("mehndi for Karwa Chauth")).toBe("mehendi");
    expect(termOf("मेहँदी")).toBe("mehendi");
    expect(termOf("केक")).toBe("cake");
    expect(termOf("a good plumber")).toBeNull();
    // whole words only in English: "art" is not inside "smart"
    expect(termOf("smart watch repair")).toBeNull();
  });
  it("every term has an EN and HI label", () => {
    for (const k of DEMAND_TERMS) {
      expect((en as { discover: { terms: Record<string, string> } }).discover.terms[k], k).toBeTruthy();
      expect((hi as { discover: { terms: Record<string, string> } }).discover.terms[k], k).toBeTruthy();
    }
  });
  it("the SQL list of public demand terms is exactly the map's keys", () => {
    const sql = readFileSync("supabase/migrations/20261218100000_s9_discovery.sql", "utf8");
    const body = sql.slice(sql.indexOf("function private.demand_known_terms()"));
    const from = body.indexOf("array[") + 6;
    const list = body.slice(from, body.indexOf("]", from)).match(/'([a-z_]+)'/g)!.map((s) => s.slice(1, -1));
    expect([...list].sort()).toEqual([...DEMAND_TERMS].sort());
  });
  it("search: synonyms, prefixes and category labels (EN and HI)", () => {
    expect(expandQuery("dance", labels).categories).toContain("dance");
    expect(expandQuery("नृत्य", labels).categories).toContain("dance");
    expect(expandQuery("Kathak", labels).categories).toContain("dance");
    expect(expandQuery("swim", labels).words).toContain("swimming");
    expect(expandQuery("tutor", labels).categories).toEqual(expect.arrayContaining(["tuition", "tutoring_1on1"]));
    expect(expandQuery("सिलाई", labels).categories).toContain("tailoring");
    expect(expandQuery("art", labels).categories).toContain("art_craft");
    expect(expandQuery("", labels)).toEqual({ words: [], categories: [] });
    expect(expandQuery("x", labels)).toEqual({ words: [], categories: [] });
    expect(expandQuery("a".repeat(500), labels).words.every((w) => w.length <= 80)).toBe(true);
  });
  it("R5b · everyday words find food: what you type for tonight's dinner names no category", () => {
    for (const q of ["food", "Food!", "khana", "dinner", "lunch", "tiffin", "thali", "home food tonight", "ghar ka khana", "खाना", "घर का खाना", "डिनर", "आज का खाना"])
      expect(expandQuery(q, labels).categories, q).toContain("healthy_meals");
    expect(expandQuery("food", labels).categories).toEqual(expect.arrayContaining(["cakes_bakes", "pickles", "snacks", "tiffin"]));
    // "classes" alone means all of them, "dance classes" only dance.
    expect(expandQuery("classes", labels).categories).toEqual(expect.arrayContaining(["dance", "chess"]));
    expect(expandQuery("dance classes", labels).categories).toEqual(["dance"]);
    expect(expandQuery("swimming class", labels).categories).toEqual([]);
    // Only what was asked for: no food for dance, no dance for food.
    expect(expandQuery("dance", labels).categories).not.toContain("healthy_meals");
    expect(expandQuery("cake", labels).categories).not.toContain("healthy_meals");
    expect(expandQuery("ghar ka khana", labels).categories).not.toContain("dance");
  });
  it("R5b · small words are not searched for: \"ka\" is inside Kathak, \"for\" is in every text", () => {
    expect(expandQuery("ghar ka khana", labels).words).not.toContain("ka");
    expect(expandQuery("घर का खाना", labels).words).not.toContain("का");
    expect(expandQuery("yoga for adults", labels).words).not.toContain("for");
    expect(expandQuery("home food tonight", labels).words).not.toEqual(expect.arrayContaining(["home"]));
    expect(expandQuery("PT", labels).words).toEqual(["pt"]);
    expect(expandQuery("home decor", labels).categories).toContain("crafts_decor");
  });
});

describe("feed", () => {
  it("order: own tower → clubhouse → the rest; newest first inside each group", () => {
    const cards = [
      card({ id: "a", tower: "A1", published_at: "2026-12-11T00:00:00Z" }),
      card({ id: "b", tower: "B2", published_at: "2026-12-01T00:00:00Z" }),
      card({ id: "c", location_kind: "clubhouse", tower: null, published_at: "2026-12-05T00:00:00Z" }),
      card({ id: "d", tower: "B2", published_at: "2026-12-09T00:00:00Z" }),
      card({ id: "e", tower: "A3", published_at: "2026-12-12T00:00:00Z" }),
    ];
    expect(orderFeed(cards, "B2").map((c) => c.id)).toEqual(["d", "b", "c", "e", "a"]);
    expect(orderFeed(cards, null).map((c) => c.id)).toEqual(["c", "e", "a", "d", "b"]);
  });
  it("buckets come from the catalog keys; events are Play & events", () => {
    expect(bucketOf({ type: "class", category: "yoga_fitness" })).toBe("movement");
    expect(bucketOf({ type: "class", category: "abacus" })).toBe("learning");
    expect(bucketOf({ type: "class", category: "public_speaking" })).toBe("growing");
    expect(bucketOf({ type: "event", category: "birthday" })).toBe("play");
    expect(bucketOf({ type: "class", category: "other" })).toBeNull();
    expect(bucketOf({ type: "food", category: "tiffin" })).toBeNull();
    expect(bucketsWithPages([card(), card({ category: "chess" })])).toEqual(["movement", "learning"]);
  });
  it("next class: soonest weekly start in India time, weekday times win, a class that started moves to next week", () => {
    // Monday 10 Dec 2026? — use a fixed instant: Wed 9 Dec 2026 15:00 IST = 09:30 UTC
    const wed3pm = new Date("2026-12-09T09:30:00Z");
    expect(nextClass([batch({ days: [1, 3] })], wed3pm)).toEqual({ dow: 3, start: "16:30", batch: 0 });
    const wed5pm = new Date("2026-12-09T11:30:00Z");
    expect(nextClass([batch({ days: [1, 3] })], wed5pm)).toEqual({ dow: 1, start: "16:30", batch: 0 });
    expect(nextClass([batch({ days: [4], day_times: { "4": ["18:30", "19:30"] } }), batch({ days: [5], start: "10:00" })], wed5pm))
      .toEqual({ dow: 4, start: "18:30", batch: 0 });
    expect(nextClass([], wed5pm)).toBeNull();
  });

  // R3a (left over from R2b part 2): Tue + Fri move from 5 PM to 7 PM, and Wed to 9 AM, from Mon, 28 Dec 2026.
  const moved = () => batch({ days: [2, 3, 5], start: "19:00", end: "20:00", day_times: { "3": ["09:00", "10:00"], "5": ["18:00", "19:00"] }, new_from: "2026-12-28", before: { "2": ["17:00", "18:00"], "3": ["16:00", "17:00"], "5": ["17:00", "18:00"] } });
  const at = (iso: string) => new Date(`${iso}:00+05:30`);
  it("a new weekly time: this week's classes keep the old time, the card's next class too", () => {
    // Tuesday evening: Wednesday still 4 PM. Wednesday after class: Friday still 5 PM.
    expect(nextClass([moved()], at("2026-12-22T18:30"))).toMatchObject({ dow: 3, start: "16:00" });
    expect(nextClass([moved()], at("2026-12-23T16:30"))).toMatchObject({ dow: 5, start: "17:00" });
    // Today's own class: open until its OLD start has passed, then the new time of next week.
    expect(nextClass([moved()], at("2026-12-25T16:59"))).toMatchObject({ dow: 5, start: "17:00" });
    expect(nextClass([moved()], at("2026-12-25T17:00"))).toMatchObject({ dow: 2, start: "19:00" });
  });
  it("the Sunday before, the Monday itself and after: the new time, and the line goes on Monday", () => {
    const b = [moved()];
    expect(nextClass(b, at("2026-12-27T23:59"))).toMatchObject({ dow: 2, start: "19:00" });
    expect(waitingTimes(b, at("2026-12-27T23:59"))).toMatchObject([{ from: "2026-12-28", days: [2, 3, 5] }]);
    expect(waitingTimes(b, at("2026-12-28T00:00"))).toEqual([]);
    expect(nextClass(b, at("2026-12-28T00:00"))).toMatchObject({ dow: 2, start: "19:00" });
    // A class on that Monday itself: at the new time already on Sunday night.
    const mon = batch({ days: [1], start: "18:00", new_from: "2026-12-28", before: { "1": ["17:00", "18:00"] } });
    expect(nextClass([mon], at("2026-12-27T20:00"))).toMatchObject({ dow: 1, start: "18:00" });
    expect(nextClass([mon], at("2026-12-28T17:30"))).toMatchObject({ dow: 1, start: "18:00" });
  });
  it("different times on different days: only the weekday that moves waits", () => {
    const b = batch({ days: [1, 5], start: "09:00", day_times: { "5": ["15:00", "16:00"] }, new_from: "2026-12-28", before: { "5": ["11:00", "12:00"] } });
    expect(waitingTimes([b, batch()], at("2026-12-24T10:00"))).toMatchObject([{ days: [5], from: "2026-12-28" }]);
    expect(nextClass([b], at("2026-12-24T10:00"))).toMatchObject({ dow: 5, start: "11:00" });
    // The filter finds it under its new time.
    expect(matchesFilters(card({ batches: [batch({ days: [2], start: "17:00", new_from: "2026-12-28", before: { "2": ["10:00", "11:00"] } })] }), { time: "evening" })).toBe(true);
    expect(matchesFilters(card({ batches: [batch({ days: [2], start: "17:00", new_from: "2026-12-28", before: { "2": ["10:00", "11:00"] } })] }), { time: "morning" })).toBe(false);
  });
  it("price: lowest fee, free wins; age bands in order", () => {
    expect(lowestFee([batch({ fee: 1500 }), batch({ fee: 200, cycle: "per_session" })])).toEqual({ fee: 200, cycle: "per_session" });
    expect(lowestFee([batch({ fee: 0 })])).toEqual({ fee: 0, cycle: "monthly" });
    expect(lowestFee([])).toBeNull();
    expect(ageBands(card({ batches: [batch({ age_band: "8-10" }), batch({ age_band: "2-4" })] }))).toEqual(["2-4", "8-10"]);
    expect(ageBands(card({ batches: [], audience: ["everyone"] }))).toEqual([]);
  });
  it("filters: URL parse and build round-trip; junk is ignored", () => {
    const v = parseView({ c: "learn", b: "movement", age: "5-7", day: "weekdays", time: "evening", price: "1000", seats: "1" });
    expect(viewHref(v)).toBe("/?c=learn&b=movement&age=5-7&day=weekdays&time=evening&price=1000&seats=1");
    expect(parseView(new URLSearchParams(viewHref(v).slice(2)))).toEqual(v);
    expect(parseFilters({ age: "99", day: "funday", price: "5", seats: "yes" })).toEqual({});
    expect(parseView({ c: "food", b: "movement" }).b).toBeNull();
    expect(viewHref({ c: null, b: null, f: {} })).toBe("/");
  });
  it("filters: one batch must meet them all; pages without batches only pass the age filter", () => {
    const c = card({ batches: [batch({ age_band: "5-7", days: [6] }), batch({ age_band: "8-10", days: [1] })] });
    expect(matchesFilters(c, { age: "5-7", day: "weekend" })).toBe(true);
    expect(matchesFilters(c, { age: "5-7", day: "weekdays" })).toBe(false);
    expect(matchesFilters(c, { time: "evening" })).toBe(true);
    expect(matchesFilters(c, { time: "morning" })).toBe(false);
    expect(matchesFilters(card({ batches: [batch({ fee: 2500 })] }), { price: "2000" })).toBe(false);
    expect(matchesFilters(card({ batches: [batch({ fee: 0 })] }), { price: "free" })).toBe(true);
    expect(matchesFilters(card({ batches: [batch({ fee: 200, cycle: "per_session" })] }), { price: "1000" })).toBe(false);
    expect(matchesFilters(card({ batches: [batch({ full: true, seats_left: 0 })] }), { seats: true })).toBe(false);
    const food = card({ type: "food", batches: [], audience: ["everyone"] });
    expect(matchesFilters(food, { age: "adults" })).toBe(true);
    expect(matchesFilters(food, { day: "weekend" })).toBe(false);
  });
  it("view: chip and bucket narrow the list", () => {
    const list = [card({ id: "1" }), card({ id: "2", type: "event", category: "playdate", batches: [] }), card({ id: "3", type: "food", category: "tiffin", batches: [] }), card({ id: "4", type: "made", category: "candles", batches: [] })];
    expect(applyView(list, parseView({ c: "learn" })).map((c) => c.id)).toEqual(["1", "2"]);
    expect(applyView(list, parseView({ c: "learn", b: "play" })).map((c) => c.id)).toEqual(["2"]);
    expect(applyView(list, parseView({ c: "services" })).map((c) => c.id)).toEqual(["4"]);
    expect(applyView(list, parseView({})).length).toBe(4);
  });
});
