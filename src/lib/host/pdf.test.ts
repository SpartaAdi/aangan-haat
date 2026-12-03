import { describe, expect, it } from "vitest";
import { A5_PT, jpegToPdf } from "./pdf";

const latin1 = (b: Uint8Array) => Array.from(b, (c) => String.fromCharCode(c)).join("");

describe("jpegToPdf", () => {
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 0xff, 0xd9]);
  const pdf = jpegToPdf(jpeg, { w: 1748, h: 2480 }, A5_PT, "Poster (k7m2qx)");
  const text = latin1(pdf);

  it("is one A5 page holding the image", () => {
    expect(text.startsWith("%PDF-1.4")).toBe(true);
    expect(text.match(/\/Type \/Page(?!s)/g)).toHaveLength(1);
    expect(text).toContain("/MediaBox [0 0 419.53 595.28]");
    expect(text).toContain("/Width 1748 /Height 2480");
    expect(text).toContain("/Filter /DCTDecode /Length 9");
    expect(text.trimEnd().endsWith("%%EOF")).toBe(true);
  });

  it("has a correct cross-reference table (every offset points at its object)", () => {
    const xrefAt = Number(text.match(/startxref\n(\d+)/)![1]);
    expect(text.slice(xrefAt, xrefAt + 4)).toBe("xref");
    const entries = text.slice(xrefAt).match(/(\d{10}) 00000 n /g)!.map((e) => Number(e.slice(0, 10)));
    expect(entries).toHaveLength(6);
    entries.forEach((off, i) => expect(text.slice(off, off + 8)).toBe(`${i + 1} 0 obj\n`));
  });

  it("escapes the title", () => {
    expect(text).toContain("/Title (Poster \\(k7m2qx\\))");
  });
});
