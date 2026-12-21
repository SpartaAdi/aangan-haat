import "server-only";
import { loadLegal } from "@/lib/legal/load";
import type { Inline } from "@/lib/legal/markdown";
import type { IdeaRule } from "./load";

/**
 * The permissions card quotes the Terms of Use word for word (content/legal/<version>/terms.en.md): it never invents a
 * permission. Each rule is the Terms bullet that starts with this text. If the Terms change and a bullet is gone, the
 * line is left out (and the unit test fails), never rewritten here.
 */
const STARTS: Record<IdeaRule | "responsibility", string> = {
  responsibility: "Your class, your responsibility.",
  truth: "Tell the truth.",
  parents: "Add only parents who agreed.",
  photos: "Photos show the space, never children.",
  number: "Your number reaches neighbours.",
  food: "Food pages need an FSSAI number.",
  excluded: "offers an excluded category:",
};

const plain = (items: Inline[]) => items.map((x) => x.v).join("");

export function termsLine(rule: IdeaRule | "responsibility"): Inline[] | null {
  const start = STARTS[rule];
  for (const b of loadLegal("terms")) {
    if (b.t !== "ul") continue;
    const hit = b.items.find((item) => plain(item).trimStart().startsWith(start));
    if (hit) return hit;
  }
  return null;
}

/** The disclaimer shown on every permissions card: Terms §5 "Your class, your responsibility". */
export const disclaimerLine = () => termsLine("responsibility");
