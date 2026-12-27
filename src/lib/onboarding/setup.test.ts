import { afterEach, describe, expect, it, vi } from "vitest";
import { hostStateKeysFor } from "@/lib/host/state-keys";
import { openAt, newHostDraft, parseHostDraft, readyToSave, type HostDraft } from "./draft";
import { audienceOf, emptyFirst, endOf, feeOf, firstNeeds, firstToSave, nextScreen, parseAnswers, parseFirst, parseRoad, roadCode, screensFor, setupSignIn, signInRoad, stateMissing, stepOf, type SetupFirst } from "./setup";
import { WORDS_MS, forgetWords, keepWords, tidyWords, wordsFor } from "./words";
import { KEEP_MS, dropPhotos, keepPhoto, keptPhotos, tidyPhotos } from "./photos";

const NEW = { guest: true, flat: true };
const cls: SetupFirst = { ...emptyFirst, days: [1, 3], start: "17:00", ages: "5-7", price: "1500" };

describe("R4a · Step X of Y is counted for this person", () => {
  it("a new host: 8 screens, food 9", () => {
    expect(screensFor("class", NEW)).toEqual(["kind", "basics", "first", "photos", "states", "signin", "flat", "send"]);
    expect(stepOf("send", "service", NEW)).toEqual({ step: 8, total: 8 });
    expect(stepOf("food", "food", NEW)).toEqual({ step: 8, total: 9 });
    expect(stepOf("send", "food", NEW)).toEqual({ step: 9, total: 9 });
    expect(stepOf("kind", null, NEW)).toEqual({ step: 1, total: 8 });
  });
  it("someone who is signed in skips sign-in; a parent with a confirmed flat skips the paper too", () => {
    expect(stepOf("send", "class", { guest: false, flat: true })).toEqual({ step: 7, total: 7 });
    expect(stepOf("send", "class", { guest: false, flat: false })).toEqual({ step: 6, total: 6 });
    expect(stepOf("send", "food", { guest: false, flat: false }).total).toBe(7);
  });
  it("the road survives in the address, and nothing else does", () => {
    for (const road of [NEW, { guest: false, flat: true }, { guest: true, flat: false }, { guest: false, flat: false }]) expect(parseRoad(roadCode(road))).toEqual(road);
    for (const bad of [undefined, "", "x", "fg", "gfg"]) expect(parseRoad(bad)).toBeNull();
    expect(setupSignIn(signInRoad("food"))).toEqual({ type: "food" });
    expect(setupSignIn(signInRoad(null))).toEqual({ type: null });
    for (const other of [undefined, "/", "/host", "/onboarding/setup?s=send", "/onboarding/setup?k=evil"]) expect(setupSignIn(other)).toBeNull();
  });
});

describe("R4a · screen 3 names what is missing, first thing first", () => {
  it("class: days, start, ages, fee", () => {
    expect(firstNeeds("class", emptyFirst)).toBe("days");
    expect(firstNeeds("class", { ...cls, start: "" })).toBe("start");
    expect(firstNeeds("class", { ...cls, ages: "" })).toBe("ages");
    expect(firstNeeds("class", { ...cls, price: "" })).toBe("fee");
    expect(firstNeeds("class", { ...cls, price: "15oo" })).toBe("fee");
    expect(firstNeeds("class", cls)).toBeNull();
  });
  it("food: what, price, veg or egg, allergens, and egg stands in both", () => {
    const f = { ...emptyFirst, item: "Cake", price: "250" };
    expect(firstNeeds("food", { ...f, item: " " })).toBe("item");
    expect(firstNeeds("food", f)).toBe("mark");
    expect(firstNeeds("food", { ...f, veg: "veg" })).toBe("allergens");
    expect(firstNeeds("food", { ...f, veg: "egg", allergens: ["milk"] })).toBe("eggmark");
    expect(firstNeeds("food", { ...f, veg: "veg", allergens: ["egg"] })).toBe("eggmark");
    expect(firstNeeds("food", { ...f, veg: "egg", allergens: ["egg", "milk"] })).toBeNull();
    expect(firstNeeds("food", { ...f, veg: "veg", allergens: ["none"] })).toBeNull();
  });
  it("service needs no more than a name and a price; made at home also asks ready or to order; an event nothing", () => {
    const f = { ...emptyFirst, item: "Diya", price: "50" };
    expect(firstNeeds("service", f)).toBeNull();
    expect(firstNeeds("made", f)).toBe("mode");
    expect(firstNeeds("made", { ...f, mode: "order" })).toBeNull();
    expect(firstNeeds("event", emptyFirst)).toBeNull();
  });
  it("a fee is whole rupees up to 1,00,000", () => {
    expect([feeOf("1500"), feeOf("₹1,500"), feeOf("0"), feeOf("100000"), feeOf("100001"), feeOf("99.50"), feeOf("abc")]).toEqual([1500, 1500, 0, 100000, null, null, null]);
  });
  it("what is saved is what stood in the boxes; a half-filled screen is saved as nothing", () => {
    expect(firstToSave("class", cls, "Dance")).toEqual({ name: "Dance", days: [1, 3], start: "17:00", end: "18:00", age_band: "5-7", capacity: 12, fee: 1500, cycle: "monthly" });
    expect(firstToSave("made", { ...emptyFirst, item: " Diya ", price: "50.50", mode: "order", count: 3 }, "x")).toEqual({ name: "Diya", price_paise: 5050, stock: null, lead_days: 3 });
    expect(firstToSave("class", { ...cls, price: "" }, "Dance")).toBeNull();
  });
  it("the end is one hour later, never past 10 PM", () => {
    expect([endOf({ start: "17:30", end: "" }), endOf({ start: "21:30", end: "" }), endOf({ start: "17:00", end: "18:30" }), endOf({ start: "", end: "" })]).toEqual(["18:30", "22:00", "18:30", ""]);
  });
  it("who the page is for follows the first batch", () => {
    expect(audienceOf("class", cls, ["everyone"])).toEqual(["5-7"]);
    expect(audienceOf("food", cls, ["5-7"])).toEqual(["everyone"]);
  });
  it("whatever the phone holds becomes clean answers", () => {
    expect(parseFirst(null)).toEqual(emptyFirst);
    expect(parseFirst({ days: [3, 1, 1, 9, "2"], start: "17:15", ages: "0-1", seats: 9999, price: 5, veg: "meat", allergens: ["milk", "arsenic"], mode: "x" })).toEqual({ ...emptyFirst, days: [1, 3], allergens: ["milk"] });
    expect(parseFirst({ start: "17:00", end: "16:00" })).toMatchObject({ start: "17:00", end: "" });
  });
});

describe("R4a · Host states: nothing is answered beforehand, Next names the first open line", () => {
  it("seven lines for a class, four for the others", () => {
    expect(hostStateKeysFor("class")).toHaveLength(7);
    expect(stateMissing("class", {})).toBe("smoke_free");
    expect(stateMissing("class", { smoke_free: false })).toBe("pets");
    const four = { smoke_free: true, pets: false, air_purifier: false, camera: true };
    expect(stateMissing("food", four)).toBeNull();
    expect(stateMissing("class", four)).toBe("first_aid");
  });
  it("only real yes and no count", () => {
    expect(parseAnswers({ smoke_free: "yes", pets: false, evil: true })).toEqual({ pets: false });
    expect(newHostDraft().answers).toEqual({});
  });
});

describe("R4a · a draft from before R4a, or a half one, opens at the first screen that isn't done", () => {
  const old = { id: "6f1c2b6e-1d7a-4d8e-9a54-5b1f4c0b8f11", type: "class", category: "dance", categoryOther: "", name: "Dance class", nameIsSuggested: true, location: "tower", tower: "B2", audience: ["5-7"] };
  it("nothing → 1, a kind → 2, name and place → 3, then photos, then the lines", () => {
    expect(openAt(null)).toBe(1);
    expect(openAt(newHostDraft())).toBe(1);
    expect(openAt(parseHostDraft({ ...old, category: null }))).toBe(2);
    const d = parseHostDraft(old)!;
    expect(d).toMatchObject({ first: emptyFirst, answers: {} });
    expect(openAt(d)).toBe(3);
    expect(openAt({ ...d, first: cls })).toBe(4);
    expect(openAt({ ...d, first: cls, answers: { pets: true } })).toBe(5);
  });
  it("saved only when every line is answered", () => {
    const d: HostDraft = { ...parseHostDraft(old)!, first: cls };
    expect(readyToSave(d)).toBe(false);
    expect(readyToSave({ ...d, answers: Object.fromEntries(hostStateKeysFor("class").map((k) => [k, false])) })).toBe(true);
  });
});

describe("R4a · after sign-in, the next screen is the first one that still needs something", () => {
  it("in order, and Check and send at the end", () => {
    expect(nextScreen(["flat", "photos", "bio", "agreement", "send"])).toBe("photos");
    expect(nextScreen(["flat", "photos", "bio", "send"], ["photos"])).toBe("flat");
    expect(nextScreen(["declaration", "send"])).toBe("food");
    expect(nextScreen(["mobile", "bio", "when", "agreement", "send"])).toBe("send");
    expect(nextScreen([])).toBe("send");
  });
});

describe("R4a · what waits on the phone goes when it is sent, at sign-out, and after 7 days", () => {
  afterEach(async () => {
    vi.useRealTimers();
    forgetWords();
    await dropPhotos();
  });
  it("typed words belong to one page", () => {
    keepWords("a", { bio: "I teach" });
    keepWords("a", { fssai: "2242" });
    expect(wordsFor("a")).toEqual({ bio: "I teach", fssai: "2242" });
    expect(wordsFor("b")).toEqual({});
    tidyWords(Date.now() + WORDS_MS - 1000);
    expect(wordsFor("a").bio).toBe("I teach");
    tidyWords(Date.now() + WORDS_MS + 1000);
    expect(wordsFor("a")).toEqual({});
  });
  it("photos: at most six, never the same twice, oldest first, gone after 7 days", async () => {
    const photo = (draft: string, hash: string) => ({ draft, hash, large: new ArrayBuffer(1), small: new ArrayBuffer(1), width: 4, height: 3 });
    expect(await keepPhoto(photo("a", "1"))).toBe("kept");
    expect(await keepPhoto(photo("a", "1"))).toBe("same");
    for (const h of ["2", "3", "4", "5", "6"]) expect(await keepPhoto(photo("a", h))).toBe("kept");
    expect(await keepPhoto(photo("a", "7"))).toBe("six");
    expect(await keepPhoto(photo("b", "1"))).toBe("kept");
    expect((await keptPhotos("a")).map((p) => p.hash)).toEqual(["1", "2", "3", "4", "5", "6"]);
    await dropPhotos("a");
    expect(await keptPhotos("a")).toEqual([]);
    await tidyPhotos(Date.now() + KEEP_MS - 1000);
    expect(await keptPhotos("b")).toHaveLength(1);
    await tidyPhotos(Date.now() + KEEP_MS + 1000);
    expect(await keptPhotos("b")).toEqual([]);
  });
});
