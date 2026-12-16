import { ArrowLeft } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import type { MenuItem } from "@/lib/food/load";
import { cn } from "@/lib/utils";

/** S11a · small shared pieces for the host food screens (server components, no client JS). */

export const input = "block min-h-[52px] w-full rounded-chip border-[1.5px] border-ink-3/40 bg-surface px-3 text-body text-ink outline-none focus:border-brand";
export const label = "block text-body-strong text-ink";
export const card = "rounded-card bg-surface p-4 shadow-card";

export async function Back({ href }: { href: string }) {
  const t = await getTranslations("page");
  return (
    <Link href={href} prefetch={false} aria-label={t("back")} className="pressable -ml-2 grid size-11 shrink-0 place-items-center rounded-pill text-ink">
      <ArrowLeft className="size-6" aria-hidden />
    </Link>
  );
}

/** A problem from the last submit (?e=...), read aloud. */
export function Problem({ text }: { text: string | null }) {
  if (!text) return null;
  return (
    <p role="alert" className="rounded-card bg-danger/10 p-3 text-body font-semibold text-danger" data-testid="food-error">
      {text}
    </p>
  );
}

/**
 * Veg / egg mark (the FSSAI-style square: green dot = veg, brown triangle = egg) + the allergen line. On every item,
 * never behind a tap (aangan-ui §3). Words, not colour alone.
 */
export function VegMark({ veg, label: text }: { veg: "veg" | "egg"; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-small font-semibold text-ink-2" data-testid="veg-mark" data-mark={veg}>
      <span aria-hidden className={cn("grid size-4 shrink-0 place-items-center rounded-[3px] border-[1.5px]", veg === "veg" ? "border-success" : "border-[#8a4b1d]")}>
        {veg === "veg" ? <span className="size-2 rounded-pill bg-success" /> : <span className="size-0 border-x-[4px] border-b-[7px] border-x-transparent border-b-[#8a4b1d]" />}
      </span>
      {text}
    </span>
  );
}

export async function ItemFacts({ item }: { item: MenuItem }) {
  const t = await getTranslations("food");
  const list = item.allergens.filter((a) => a !== "none");
  return (
    <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
      <VegMark veg={item.veg} label={item.veg === "veg" ? t("markVeg") : t("markEgg")} />
      <span className="text-small text-ink-2" data-testid="item-allergens">
        {list.length ? t("allergensLine", { list: list.map((a) => t(`allergen.${a}`)).join(", ") }) : t("allergensNone")}
      </span>
    </span>
  );
}
