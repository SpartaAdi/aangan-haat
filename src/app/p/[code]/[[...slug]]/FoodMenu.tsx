import { FileCheck2 } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { ItemFacts } from "@/app/host/food/ui";
import type { MenuItem } from "@/lib/food/load";
import { rupees } from "@/lib/food/rules";
import { cn } from "@/lib/utils";

/**
 * S11a · the menu on a live food page: veg/egg mark and allergens on every item (never behind a tap, aangan-ui §3),
 * shelf note, "8 left" / "Sold out" from the seller's logged orders. The chip states a fact only (rule 8).
 */
export async function FoodMenu({ items, fssaiNo }: { items: MenuItem[]; fssaiNo: string | null }) {
  const t = await getTranslations("food");
  return (
    <section className="space-y-3" data-testid="public-menu">
      {fssaiNo && (
        <p className="inline-flex flex-wrap items-center gap-x-2 gap-y-1 rounded-chip bg-chip-neutral px-3 py-1.5 text-small text-ink" data-testid="fssai-chip">
          <FileCheck2 className="size-4 shrink-0 text-ink-2" aria-hidden />
          <span className="font-semibold">{t("chip")}</span>
          <span className="tabular-nums text-ink-2">{fssaiNo}</span>
        </p>
      )}
      <h2 className="font-display text-h2 text-ink">{t("pubMenu")}</h2>
      {items.length === 0 ? (
        <p className="text-body text-ink-2" data-testid="menu-soon">{t("menuSoon")}</p>
      ) : (
        <ul className="space-y-2">
          {items.map((m) => (
            <li key={m.id} className={cn("rounded-card bg-surface p-4 shadow-card", m.left === 0 && "opacity-70")} data-testid="public-item">
              <p className="flex items-baseline justify-between gap-3">
                <span className="min-w-0 break-words text-body-strong text-ink">{m.name}</span>
                <span className="shrink-0 font-display text-h2 text-ink">{rupees(m.price)}</span>
              </p>
              {m.unit && <p className="text-small text-ink-2">{m.unit}</p>}
              <ItemFacts item={m} />
              <p className="mt-1 flex flex-wrap items-center gap-x-3 text-small text-ink-2">
                <span>{m.shelf ? t("keepsFor", { note: m.shelf }) : t("fresh")}</span>
                {m.left !== null && (
                  <span className={cn("font-semibold", m.left > 0 ? "text-success-ink" : "text-danger")} data-testid="public-left">
                    {m.left > 0 ? t("left", { n: m.left }) : t("soldOut")}
                  </span>
                )}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
