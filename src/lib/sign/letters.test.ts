// @vitest-environment node
import { describe, expect, it } from "vitest";
import { boardPaths, boardSvg } from "./paint";
import { nameLetters } from "./letters";

const box = { width: 600, height: 180, sizes: [96, 80, 66, 54, 44] };

describe("a name as joined letters (the share picture)", () => {
  it("sets a Hindi name: every letter is in the font, and it comes back as a drawing, not as text", async () => {
    const n = await nameLetters("मीरा की रसोई", box);
    expect(n).not.toBeNull();
    expect(n!.svg).toContain("<path");
    expect(n!.svg).not.toContain("<text");
    expect(n!.width).toBeLessThanOrEqual(600);
    expect(n!.lines).toBe(1);
  });
  it("joins the letters: a half letter and its neighbour become one shape, so the word is narrower than its letters apart", async () => {
    // "क्ष" as one conjunct against क, the halant's letter and ष standing alone.
    const joined = await nameLetters("क्ष", { ...box, sizes: [80] });
    const apart = await nameLetters("क ष", { ...box, sizes: [80] });
    expect(joined!.width).toBeLessThan(apart!.width * 0.75);
    expect(joined!.svg.match(/<path/g)!.length).toBe(1);
  });
  it("never breaks inside a word: a long word makes the letters smaller, and lines break only at spaces", async () => {
    const n = await nameLetters("Venkatalakshmi's Bharatanatyam and Carnatic Music Academy 12", box);
    expect(n!.size).toBeLessThan(96);
    expect(n!.width).toBeLessThanOrEqual(600);
    expect(n!.height).toBeLessThanOrEqual(181);
    const one = await nameLetters("Q", box);
    expect(one!.size).toBe(96);
  });
  it("a name longer than the room ends with an ellipsis, inside the box", async () => {
    const n = await nameLetters("w".repeat(12) + " " + "m".repeat(12) + " " + "W".repeat(12) + " " + "M".repeat(12) + " tail", { width: 300, height: 100, sizes: [44] });
    expect(n!.width).toBeLessThanOrEqual(300);
    expect(n!.height).toBeLessThanOrEqual(101);
  });
  it("a little picture in a name is left out and the words are drawn; a name of pictures alone gives nothing", async () => {
    const plain = await nameLetters("Ritu's Cakes", { width: 600, height: 300, sizes: [80, 60, 40] });
    const cake = await nameLetters("Ritu's Cakes 🎂", { width: 600, height: 300, sizes: [80, 60, 40] });
    expect(cake).not.toBeNull();
    expect(cake!.svg).toBe(plain!.svg);
    expect(await nameLetters("👩🏽‍🍳 मीरा की रसोई", { width: 600, height: 300, sizes: [80, 60, 40] })).not.toBeNull();
    expect(await nameLetters("🎂🎂", { width: 600, height: 300, sizes: [80, 60, 40] })).toBeNull();
  });
  it("a script the font doesn't have gives nothing, so the picture falls back: a broken letter is worse than none", async () => {
    expect(await nameLetters("ਮੀਰਾ ਦੀ ਰਸੋਈ", box)).toBeNull();
    expect(await nameLetters("   ", box)).toBeNull();
  });
});

describe("the board as outlines", () => {
  it("has a whole number of scallops and stays inside its box", () => {
    const b = boardPaths(668, 384, 40, "solid");
    expect(b.board.match(/a[\d.]+ 28 0 0 1/g)!.length).toBe(12);
    expect(b.board.startsWith("M0 356")).toBe(true);
  });
  it("each frame is drawn differently", () => {
    const kinds = (["solid", "double", "dashed", "dotted"] as const).map((k) => JSON.stringify(boardPaths(400, 300, 20, k).frame));
    expect(new Set(kinds).size).toBe(4);
    expect(boardPaths(400, 300, 20, "double").frame).toHaveLength(2);
    expect(boardSvg(400, 300, 20, 2, "#4A22C4", "#FFB020")).toContain('stroke-dasharray="6 4.4"');
  });
});
