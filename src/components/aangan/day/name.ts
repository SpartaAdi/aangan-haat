import type { getTranslations } from "next-intl/server";
import type { Kid } from "@/lib/day/rules";

/** "Riya", "You", or "Your child · Ages 5–7" when the host wrote no name. Never the roster's phone-tail name. */
export const nameOf = (t: Awaited<ReturnType<typeof getTranslations<"day">>>) => (k: Kid) => k.child?.trim() || (k.age_band === "adults" ? t("you") : t("childAges", { band: k.age_band.replace("-", "–") }));
