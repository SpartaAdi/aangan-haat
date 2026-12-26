import { DOT } from "@/components/aangan/Dotted";
import { FileCheck2 } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { VegMark } from "@/app/host/food/ui";
import type { MenuDrop, MenuItem } from "@/lib/food/load";
import { rupees } from "@/lib/food/rules";
import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

/**
 * S11a · the menu on a live food page: veg/egg mark and allergens on every item (never behind a tap, aangan-ui §3),
 * shelf note, "8 left" / "Sold out" from the seller's logged orders. The chip states a fact only (rule 8).
 */
export async function FoodMenu({ items, fssaiNo, drop, follow }: { items: MenuItem[]; fssaiNo: string | null; drop?: MenuDrop | null; follow?: ReactNode }) {
  const t = await getTranslations("food");
  const locale = await getLocale();
  // S11a Part F: "Christmas menu · order by 22 Dec, 6 PM", or "Orders closed" once that time has passed.
  const by = drop
    ? new Intl.DateTimeFormat(locale === "hi" ? "hi-IN" : "en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" }).format(new Date(drop.order_by))
    : "";
  const has = (m: MenuItem) => m.allergens.filter((a) => a !== "none");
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
      {follow}
      {drop && (
        <p className="rounded-card bg-brand-tint p-3 text-body text-ink" data-testid="drop-banner" data-closed={drop.closed ? "1" : "0"}>
          <span className="font-semibold">{drop.name}</span>
          {" · "}
          {drop.closed ? <span className="font-semibold text-danger">{t("dropClosed")}</span> : t("dropOrderBy", { date: by })}
        </p>
      )}
      {items.length === 0 ? (
        <p className="text-body text-ink-2" data-testid="menu-soon">{t("menuSoon")}</p>
      ) : (
        <ul className="lines">
          {items.map((m) => (
            <li key={m.id} className={cn("py-3", (m.left === 0 || m.closed) && "opacity-70")} data-testid="public-item" data-closed={m.closed ? "1" : "0"}>
              <p className="flex items-baseline justify-between gap-3">
                <span className="min-w-0 break-words text-body-strong text-ink">{m.name}</span>
                <span className="max-w-[55%] shrink-0 text-right text-small text-ink-2">
                  <span className="num-value text-h2 text-ink">{rupees(m.price)}</span>
                  {m.unit && (/^\d/.test(m.unit) ? DOT : " ")}
                  {m.unit}
                </span>
              </p>
              {m.drop && drop && (
                <p className="mt-1 text-small font-semibold" data-testid="public-drop-item">
                  <span className="text-brand">{drop.name}</span>
                  {m.closed && <span className="text-danger"> · {t("dropClosed")}</span>}
                </p>
              )}
              <p className="mt-1">
                <VegMark veg={m.veg} label={m.veg === "veg" ? t("markVeg") : t("markEgg")} />
                {/* R3a: her own words about it, said as hers (lawyer row 78). Never "allergen-free". */}
                <span className="block break-words text-small text-ink-2" data-testid="item-allergens">
                  {has(m).length ? t("statesContains", { list: has(m).map((a) => t(`allergen.${a}`).toLocaleLowerCase("en")).join(", ") }) : t("statesNone")}
                </span>
              </p>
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
      {items.length > 0 && <p className="text-small text-ink-2" data-testid="the-eight">{t("eight")}</p>}
    </section>
  );
}
