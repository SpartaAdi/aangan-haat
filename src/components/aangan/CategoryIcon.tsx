import { CookingPot, Gift, Palette, PartyPopper, Scissors, type LucideProps } from "lucide-react";
import type { CategoryKey } from "@/design/tokens";

const ICONS = { learn: Palette, food: CookingPot, services: Scissors, made: Gift, events: PartyPopper } as const;

/** One unified icon set for categories (aangan-ui §2). */
export function CategoryIcon({ category, ...props }: { category: CategoryKey } & LucideProps) {
  const Icon = ICONS[category];
  return <Icon aria-hidden {...props} />;
}

/** Tailwind classes for each category's tint + ink (DESIGN.md §2 category colours). */
export const categoryClasses: Record<CategoryKey, { tint: string; ink: string }> = {
  learn: { tint: "bg-cat-learn-tint", ink: "text-cat-learn-ink" },
  food: { tint: "bg-cat-food-tint", ink: "text-cat-food-ink" },
  services: { tint: "bg-cat-services-tint", ink: "text-cat-services-ink" },
  made: { tint: "bg-cat-made-tint", ink: "text-cat-made-ink" },
  events: { tint: "bg-cat-events-tint", ink: "text-cat-events-ink" },
};
