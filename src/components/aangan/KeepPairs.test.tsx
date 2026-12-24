import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import en from "../../../messages/en.json";
import hi from "../../../messages/hi.json";
import { KeepPairs } from "./KeepPairs";

const draw = (text: string) => {
  const { container } = render(<KeepPairs text={text} />);
  return { text: container.textContent, kept: [...container.querySelectorAll(".whitespace-nowrap")].map((e) => e.textContent) };
};

describe("KeepPairs: a Hindi pair never breaks at its slash", () => {
  it.each(["box", "boxClass", "boxClassNoName", "boxWaitlist"] as const)("consentChild.%s: the same characters, both pairs kept; English is left alone", (key) => {
    expect(draw(hi.consentChild[key])).toEqual({ text: hi.consentChild[key], kept: ["का/की", "सकता/सकती"] });
    expect(draw(en.consentChild[key])).toEqual({ text: en.consentChild[key], kept: [] });
  });
  it("keeps a pair before a comma or with its full stop, at the start, at the end, and two in a row", () => {
    expect(draw("सकता/सकती, चाहूँगी/चाहूँगा। का/की").kept).toEqual(["सकता/सकती", "चाहूँगी/चाहूँगा।", "का/की"]);
  });
  it("a long typed name with a slash can still wrap, and typed code stays text", () => {
    const name = `${"आ".repeat(15)}/${"आ".repeat(15)}`;
    expect(draw(`${name} की क्लास`)).toEqual({ text: `${name} की क्लास`, kept: [] });
    expect(draw("<b>का/की</b> 1/2 A/B").text).toBe("<b>का/की</b> 1/2 A/B");
  });
});
