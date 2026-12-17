import { revealsPrivate } from "./rules";

/**
 * S13a Part 5 · "Create with AI": three copy-ready prompts (poster, WhatsApp status, Instagram post) filled from her
 * page. Aangan calls no AI and sends nothing: Copy only. Tower, never the flat (rule 10); never a child's name or
 * photo; never a phone number. The When line is her own text, so it is dropped if it looks like a flat or a phone.
 */
export type PromptFacts = { name: string; category: string; place: string; when: string | null; price: string | null };
export type PromptWords = { t: (key: string, vars?: Record<string, string>) => string };
export type PromptKind = "poster" | "status" | "insta";
export const PROMPT_KINDS: PromptKind[] = ["poster", "status", "insta"];

const FLAT = /\b[AB]\s*-?\s*\d{1,2}\s*[-/]\s*\d{2,4}\b/gi;

export function posterPrompts(f: PromptFacts, w: PromptWords): Record<PromptKind, string> {
  const when = f.when?.trim() && !revealsPrivate(f.when) ? w.t("whenPart", { when: f.when.trim() }) : "";
  const price = f.price ? w.t("pricePart", { price: f.price }) : "";
  // Page names are checked when saved, but a flat-shaped name must never reach a prompt either.
  const vars = { name: f.name.replace(FLAT, "").trim(), category: f.category, place: f.place, when, price };
  return {
    poster: w.t("posterText", vars),
    status: w.t("statusText", vars),
    insta: w.t("instaText", vars),
  };
}
