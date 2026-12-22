import { describe, expect, it } from "vitest";
import en from "@messages/en.json";
import hi from "@messages/hi.json";
import lvEn from "@messages/levels.en.json";
import lvHi from "@messages/levels.hi.json";
import { BADGES, before, canMoveUp, listProblem, MAX_MEANING, MAX_NAME, templatesFor, TEMPLATES, type Draft, type Level } from "./rules";

const d = (name: string, reached = false, meaning = ""): Draft => ({ key: name, name, meaning, reached });

describe("level lists", () => {
  it("says what is wrong before asking the database", () => {
    expect(listProblem([])).toBe("empty");
    expect(listProblem(Array.from({ length: 11 }, (_, i) => d(`L${i}`)))).toBe("many");
    expect(listProblem([d(" ")])).toBe("name");
    expect(listProblem([d("x".repeat(31))])).toBe("name");
    expect(listProblem([d("A", false, "x".repeat(101))])).toBe("meaning");
    expect(listProblem([d("A", false, "Call 9876543210")])).toBe("meaning"); // parents read this line too
    expect(listProblem([d("A", false, "Come to B2-102")])).toBe("meaning");
    expect(listProblem([d("Level 1"), d("level 1 ")])).toBe("twice");
    expect(listProblem([d("Level 1"), d("Level 2")])).toBeNull();
  });
  it("two reached levels never swap; anything else may move", () => {
    const list = [d("a", true), d("b", true), d("c"), d("e", true)];
    expect([0, 1, 2, 3].map((i) => canMoveUp(list, i))).toEqual([false, false, true, true]);
  });
  it("a class is offered its own category's list, then the plain one", () => {
    expect(templatesFor("yoga_fitness")).toEqual(["yoga", "plain"]);
    expect(templatesFor("coding")).toEqual(["plain"]);
  });
  it("after Undo the screen shows the highest level there was", () => {
    const levels: Level[] = ["1", "2", "3"].map((id) => ({ id, name: id, meaning: null, reached: true }));
    expect(before({ levels: [{ id: "2", on: "x" }, { id: "1", on: "x" }], badges: [{ id: "stage", on: "x" }] }, levels)).toEqual({ level: "2", badges: ["stage"] });
    expect(before({ levels: [], badges: [] }, levels)).toEqual({ level: null, badges: [] });
  });
});

describe("the words", () => {
  const lists = { en: lvEn, hi: lvHi } as const;
  it("every template: 5 levels, short names, the same lists in both languages", () => {
    for (const l of Object.values(lists)) {
      expect(Object.keys(l).sort()).toEqual([...TEMPLATES].sort());
      for (const t of TEMPLATES) {
        expect(l[t]).toHaveLength(5);
        expect(listProblem(l[t])).toBeNull();
        for (const x of l[t]) expect(x.name.length <= MAX_NAME && x.meaning.length <= MAX_MEANING && !/\d{2}/.test(x.name)).toBe(true);
      }
    }
  });
  it("@critical facts only: no praise, rank, score, exam board or promise in a level, badge or screen", () => {
    const no = /\b(best|star|top|topper|genius|gifted|excellent|brilliant|talent|weak|slow|behind|rank|score|marks|grade|verified|certified|certificate|approved|trinity|abrsm|cbse|icse|prarambhik|visharad|fide|streak|points|well done|winner|won)\b/i;
    const noHi = /बेस्ट|सबसे|टॉपर|होशियार|कमज़ोर|नंबर वन|सर्टिफ़िकेट|प्रमाण|विशारद|प्रारंभिक|शाबाश/;
    const all = (o: unknown): string[] => (typeof o === "string" ? [o] : o && typeof o === "object" ? Object.values(o).flatMap(all) : []);
    for (const s of [...all(lvEn), ...all(en.levels), ...all(en.myProgress)]) expect(s, s).not.toMatch(no);
    for (const s of [...all(lvHi), ...all(hi.levels), ...all(hi.myProgress)]) expect(s, s).not.toMatch(noHi);
    expect(Object.keys(en.myProgress.badge).sort()).toEqual([...BADGES].sort());
  });
  it("@critical child-3: the agreed sentence, word for word", () => {
    expect(en.myProgress.box).toBe(
      "I'm {child}'s parent or guardian. I agree that {host} can keep {child}'s level and badges for this class on Aangan, and that Aangan counts {child}'s attendance for the badges. In the app, only {host} and I see them. I can stop any time, and then they are deleted.",
    );
    expect(hi.myProgress.box).toBe(
      "मैं {child} का/की माता-पिता या अभिभावक हूँ। मैं सहमत हूँ कि {host} इस क्लास के लिए {child} का लेवल और बैज Aangan पर रख सकते हैं, और बैज के लिए Aangan {child} की अटेंडेंस गिनेगा। ऐप में ये सिर्फ़ मुझे और {host} को दिखेंगे। मैं कभी भी बंद कर सकता/सकती हूँ, तब ये डिलीट हो जाएँगे।",
    );
  });
});
