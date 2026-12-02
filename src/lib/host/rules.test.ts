import { describe, expect, it } from "vitest";
import { answersComplete, hostStateKeysFor, revealsPrivate, isPageCode, last4, openItems, pagePath, pageUrl, photoUrl, slugify, type Checklist } from "./rules";

describe("slugify", () => {
  it("makes a readable ASCII part", () => {
    expect(slugify("Priya's Dance Class")).toBe("priyas-dance-class");
    expect(slugify("  Café   Crème — Bakes! ")).toBe("cafe-creme-bakes");
  });
  it("gives an empty string for Hindi or emoji names", () => {
    expect(slugify("गीता की रसोई")).toBe("");
    expect(slugify("🎨🎨")).toBe("");
  });
  it("keeps at most 40 characters, cut at a word", () => {
    const s = slugify("Kathak and Bharatanatyam classes for little dancers in Tower B2");
    expect(s.length).toBeLessThanOrEqual(40);
    expect(s.endsWith("-")).toBe(false);
    expect(s.startsWith("kathak-and-bharatanatyam")).toBe(true);
  });
});

describe("page links", () => {
  it("uses the permanent code first, the name after", () => {
    expect(pagePath("k7m2qx", "Priya's Dance Class")).toBe("/p/k7m2qx/priyas-dance-class");
    expect(pagePath("k7m2qx", "गीता की रसोई")).toBe("/p/k7m2qx");
    expect(pageUrl("https://aangan-haat.vercel.app/", "k7m2qx", "Art")).toBe("https://aangan-haat.vercel.app/p/k7m2qx/art");
  });
  it("accepts only real codes", () => {
    expect(isPageCode("k7m2qx")).toBe(true);
    expect(isPageCode("K7M2QX")).toBe(false);
    expect(isPageCode("k7m2q0")).toBe(false); // 0 is a look-alike, never used
    expect(isPageCode("k7m2qxx")).toBe(false);
    expect(isPageCode(undefined)).toBe(false);
  });
  it("builds public photo addresses", () => {
    expect(photoUrl("https://x.supabase.co/", "b", "p", "small")).toBe("https://x.supabase.co/storage/v1/object/public/space-photos/b/p_s.jpg");
    expect(photoUrl("https://x.supabase.co", "b", "p", "large")).toBe("https://x.supabase.co/storage/v1/object/public/space-photos/b/p.jpg");
  });
});

describe("host states", () => {
  it("classes and events get seven items, others four", () => {
    expect(hostStateKeysFor("class")).toEqual(["smoke_free", "pets", "air_purifier", "camera", "first_aid", "separate_area", "parents_watch"]);
    expect(hostStateKeysFor("event")).toContain("parents_watch");
    expect(hostStateKeysFor("food")).toEqual(["smoke_free", "pets", "air_purifier", "camera"]);
  });
  it("never offers a verification-sounding item", () => {
    for (const k of hostStateKeysFor("class")) expect(k).not.toMatch(/verif|safe_|certif|approved/);
  });
  it("needs a Yes or No for every item of the type", () => {
    expect(answersComplete("food", { smoke_free: true, pets: false, air_purifier: false, camera: false })).toBe(true);
    expect(answersComplete("class", { smoke_free: true, pets: false, air_purifier: false, camera: false })).toBe(false);
    expect(answersComplete("food", null)).toBe(false);
  });
});

describe("checklist helpers", () => {
  const base: Checklist = {
    photos_live: 2, photos_pending: 0, photos_rejected: 0, photos: true, bio: true, when: true,
    host_states: true, flat: true, mobile: true, food: false, status: "draft", can_publish: true,
  };
  it("lists open items in order", () => {
    expect(openItems(base)).toEqual([]);
    expect(openItems({ ...base, photos: false, flat: false })).toEqual(["photos", "flat"]);
  });
  it("last 4 digits only", () => {
    expect(last4("919999900011")).toBe("0011");
    expect(last4(null)).toBeNull();
  });
});

describe("revealsPrivate", () => {
  it("catches flat numbers and phone numbers", () => {
    expect(revealsPrivate("Come to B2-102 at 5")).toBe("flat");
    expect(revealsPrivate("flat a3/1204")).toBe("flat");
    expect(revealsPrivate("In B2 since 2019")).toBeNull();
    expect(revealsPrivate("Call 98111 22333")).toBe("phone");
    expect(revealsPrivate("+91-98111-22333")).toBe("phone");
  });
  it("lets normal text through", () => {
    expect(revealsPrivate("Mon, Wed, Fri · 4:30–5:30 PM")).toBeNull();
    expect(revealsPrivate("I have taught for 12 years, ages 5-7, in Tower B2.")).toBeNull();
    expect(revealsPrivate("Weekdays · orders by 8 PM for the next day")).toBeNull();
  });
});
