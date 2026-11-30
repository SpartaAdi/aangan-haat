import "server-only";
import { createTranslator } from "next-intl";
import en from "@messages/en.json";
import { CATEGORIES, BUSINESS_TYPES } from "@/lib/onboarding/catalog";

/** English labels for every category key (admin form). */
export function categoryLabels(): Record<string, string> {
  const t = createTranslator({ locale: "en", messages: en, namespace: "hostCategories" });
  const out: Record<string, string> = {};
  for (const type of BUSINESS_TYPES) for (const c of CATEGORIES[type]) out[c] = t(c as "dance");
  return out;
}
