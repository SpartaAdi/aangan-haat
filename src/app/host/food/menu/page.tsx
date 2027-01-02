import { withWords } from "@/i18n/words";
import { Plus, UtensilsCrossed } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { EmptyState } from "@/components/aangan/EmptyState";
import { TopBar } from "@/components/aangan/TopBar";
import { Button } from "@/components/ui/button";
import { loadFollowCount, loadMenu } from "@/lib/food/load";
import { chosenFoodPage } from "@/lib/food/page";
import { rupees } from "@/lib/food/rules";
import { cn } from "@/lib/utils";
import { setMenuItemOn } from "../actions";
import { TellFollowers } from "../drop/TellFollowers";
import { Back, ItemFacts, card } from "../ui";

export const metadata = { title: "Your menu" };
export const dynamic = "force-dynamic";

/**
 * S11a Part A · Your menu. One standing menu (Q3): each item On / Off, an optional most-per-day, veg/egg mark and
 * allergens always shown. Meat, fish and baby food are refused by the database (private.food_blocked).
 */
async function MenuPage({ searchParams }: { searchParams: Promise<{ saved?: string; told?: string; e?: string }> }) {
  const { supabase, page } = await chosenFoodPage("/host/food/menu");
  const [t, items, followers, sp] = await Promise.all([getTranslations("food"), loadMenu(supabase, page.id), loadFollowCount(supabase, page.id), searchParams]);
  return (
    <>
      <TopBar main title={t("menuTitle")} start={<Back href="/host" />} />
      <main className="step-enter mx-auto max-w-lg space-y-4 px-4 pt-2 pb-12">
        {sp.saved === "1" && (
          <p role="status" className="text-body font-semibold text-success-ink" data-testid="item-saved">
            {t("tiffinSaved")}
          </p>
        )}
        {sp.told === "1" && (
          <p role="status" className="text-body font-semibold text-success-ink" data-testid="told">
            {t("told")}
          </p>
        )}
        {items.length === 0 ? (
          <EmptyState className="empty-cat-food" icon={<UtensilsCrossed />} title={t("menuEmpty")} tips={[t("menuEmptyTip1"), t("menuEmptyTip2")]} cta={{ label: t("addItem"), href: "/host/food/menu/item" }} />
        ) : (
          <>
            <ul className="space-y-2" data-testid="menu-list">
              {items.map((m) => (
                <li key={m.id} className={cn(card, !m.on && "opacity-70")} data-testid="menu-item" data-on={m.on ? "1" : "0"}>
                  <Link href={`/host/food/menu/item?id=${m.id}`} prefetch={false} className="pressable block">
                    <span className="flex items-baseline justify-between gap-3">
                      <span className="min-w-0 break-words text-body-strong text-ink">{m.name}</span>
                      <span className="shrink-0 num-value text-h2 text-ink">{rupees(m.price)}</span>
                    </span>
                    {m.unit && <span className="block text-small text-ink-2">{m.unit}</span>}
                    <ItemFacts item={m} />
                    {m.on && m.left !== null && (
                      <span className={cn("mt-1 inline-block rounded-chip px-2 py-0.5 text-small font-semibold", m.left > 0 ? "bg-success-tint text-success-ink" : "bg-danger-tint text-danger")} data-testid="item-left">
                        {m.left > 0 ? t("left", { n: m.left }) : t("soldOut")}
                      </span>
                    )}
                  </Link>
                  <div className="mt-2 flex items-center justify-between gap-2 border-t border-line pt-2">
                    <span className={cn("text-small font-semibold", m.on ? "text-success-ink" : "text-ink-3")}>{m.on ? t("on") : t("off")}</span>
                    <form action={setMenuItemOn}>
                      <input type="hidden" name="item" value={m.id} />
                      <input type="hidden" name="on" value={m.on ? "0" : "1"} />
                      <Button type="submit" variant="secondary" size="md" data-testid="item-toggle">
                        {m.on ? t("turnOff") : t("turnOn")}
                      </Button>
                    </form>
                  </div>
                </li>
              ))}
            </ul>
            <Button asChild>
              <Link href="/host/food/menu/item" prefetch={false} data-testid="add-item">
                <Plus aria-hidden />
                {t("addItem")}
              </Link>
            </Button>
            {page.status === "live" && <TellFollowers page={page.id} from="menu" count={followers} />}
          </>
        )}
      </main>
    </>
  );
}

export default withWords("app/host/food/menu/page", MenuPage);
