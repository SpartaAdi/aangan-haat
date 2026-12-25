import { getTranslations } from "next-intl/server";
import type { CatalogItem } from "@/lib/catalog/load";
import { cn } from "@/lib/utils";

/** S11b · the stock / made-to-order fact under a made-at-home item (host list and public page). Facts only. */
export async function StockFact({ item, className }: { item: CatalogItem; className?: string }) {
  if (item.kind !== "made") return null;
  const t = await getTranslations("catalog");
  if (item.lead !== null) {
    return <span className={cn("inline-block rounded-chip bg-chip-neutral px-2 py-0.5 text-small font-semibold text-ink-2", className)} data-testid="item-lead">{t("readyIn", { n: item.lead })}</span>;
  }
  const n = item.stock ?? 0;
  return (
    <span className={cn("inline-block rounded-chip px-2 py-0.5 text-small font-semibold", n > 0 ? "bg-success-tint text-success-ink" : "bg-danger-tint text-danger", className)} data-testid="item-stock" data-n={n}>
      {n > 0 ? t("inStock", { n }) : t("soldOut")}
    </span>
  );
}
