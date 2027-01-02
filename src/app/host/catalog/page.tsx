import { withWords } from "@/i18n/words";
import { CalendarOff, ChevronRight, Package, Plus, Scissors } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { EmptyState } from "@/components/aangan/EmptyState";
import { TopBar } from "@/components/aangan/TopBar";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/i18n/config";
import { dayMonth } from "@/lib/attendance/format";
import { loadCatalogMine } from "@/lib/catalog/load";
import { chosenCatalogPage } from "@/lib/catalog/page";
import { rupees } from "@/lib/food/rules";
import { cn } from "@/lib/utils";
import { Back, Problem, card } from "../food/ui";
import { setCatalogItemOn, setWhere } from "./actions";
import { StockFact } from "./ui";

export const metadata = { title: "Your services" };
export const dynamic = "force-dynamic";

const check =
  "pressable flex min-h-12 cursor-pointer items-center gap-3 rounded-card border-[1.5px] border-line bg-surface px-3 text-body text-ink has-[:checked]:border-brand has-[:checked]:bg-brand-tint has-[:checked]:font-semibold";

/**
 * S11b · Your services / Your items: what she offers and what it costs (each On / Off), then where (services) and
 * Away until. A page can't go live with no item on (business_publish); a live page with none says "Ask on WhatsApp".
 */
async function CatalogPage({ searchParams }: { searchParams: Promise<{ saved?: string; where?: string; away?: string; e?: string }> }) {
  const { supabase, page, kind } = await chosenCatalogPage("/host/catalog");
  const [t, tf, locale, mine, sp] = await Promise.all([getTranslations("catalog"), getTranslations("food"), getLocale() as Promise<Locale>, loadCatalogMine(supabase, page.id), searchParams]);
  const title = t("listTitle", { kind });
  const tower = page.tower?.code ?? "";
  const serves = mine.serves_at ?? [];
  return (
    <>
      <TopBar main title={title} start={<Back href="/host" />} />
      <main className="step-enter mx-auto max-w-lg space-y-4 px-4 pt-2 pb-12">
        <Problem text={sp.e ? t("errGeneric") : null} />
        {(sp.saved === "1" || sp.where === "1" || sp.away) && (
          <p role="status" className="text-body font-semibold text-success-ink" data-testid="catalog-saved">
            {sp.away === "1" ? t("awaySaved") : sp.away === "0" ? t("backSaved") : tf("tiffinSaved")}
          </p>
        )}

        {mine.items.length === 0 ? (
          <EmptyState
            className={kind === "made" ? "empty-cat-made" : "empty-cat-services"}
            icon={kind === "made" ? <Package /> : <Scissors />}
            title={t("listEmpty", { kind })}
            tips={[t("listEmptyTip1", { kind }), t("listEmptyTip2")]}
            cta={{ label: t("addItem", { kind }), href: "/host/catalog/item" }}
          />
        ) : (
          <>
            <ul className="space-y-2" data-testid="catalog-list">
              {mine.items.map((m) => (
                <li key={m.id} className={cn(card, !m.on && "opacity-70")} data-testid="catalog-item" data-on={m.on ? "1" : "0"}>
                  <Link href={`/host/catalog/item?id=${m.id}`} prefetch={false} className="pressable block">
                    <span className="flex items-baseline justify-between gap-3">
                      <span className="min-w-0 break-words text-body-strong text-ink">{m.name}</span>
                      <span className="shrink-0 num-value text-h2 text-ink">{rupees(m.price)}</span>
                    </span>
                    {m.unit && <span className="block text-small text-ink-2">{m.unit}</span>}
                    {m.note && <span className="block break-words text-small text-ink-2">{m.note}</span>}
                    <StockFact item={m} className="mt-1" />
                    {m.photo_set && !m.photo && <span className="mt-1 block text-small text-ink-3">{t("photoWaiting")}</span>}
                  </Link>
                  <div className="mt-2 flex items-center justify-between gap-2 border-t border-line pt-2">
                    <span className={cn("text-small font-semibold", m.on ? "text-success-ink" : "text-ink-3")}>{m.on ? tf("on") : tf("off")}</span>
                    <form action={setCatalogItemOn}>
                      <input type="hidden" name="item" value={m.id} />
                      <input type="hidden" name="on" value={m.on ? "0" : "1"} />
                      <Button type="submit" variant="secondary" size="md" data-testid="catalog-toggle">
                        {m.on ? tf("turnOff") : tf("turnOn")}
                      </Button>
                    </form>
                  </div>
                </li>
              ))}
            </ul>
            <Button asChild>
              <Link href="/host/catalog/item" prefetch={false} data-testid="add-catalog-item">
                <Plus aria-hidden />
                {t("addItem", { kind })}
              </Link>
            </Button>
          </>
        )}

        {kind === "service" && (
          <section className={cn(card, "space-y-3")} aria-labelledby="where-h" data-testid="where-card">
            <h2 id="where-h" className="font-display text-h2 text-ink">{t("whereTitle")}</h2>
            <form action={setWhere} className="space-y-2">
              <input type="hidden" name="page" value={page.id} />
              <label className={check}>
                <input type="checkbox" name="home" defaultChecked={serves.includes("home")} className="size-5 accent-brand" data-testid="where-home" />
                <span className="min-w-0 break-words">{tower ? t("whereHome", { tower }) : t("whereHomeNoTower")}</span>
              </label>
              <label className={check}>
                <input type="checkbox" name="visit" defaultChecked={serves.includes("visit")} className="size-5 accent-brand" data-testid="where-visit" />
                <span className="min-w-0 break-words">{t("whereVisit")}</span>
              </label>
              <p className="text-small text-ink-3">{t("whereNote")}</p>
              <Button type="submit" variant="secondary" size="md" data-testid="where-save">
                {tf("dropSave")}
              </Button>
            </form>
          </section>
        )}

        <Link href="/host/catalog/away" prefetch={false} className={cn(card, "pressable flex min-h-16 items-center gap-3")} data-testid="away-row">
          <CalendarOff className="size-6 shrink-0 text-brand" aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="block text-body-strong text-ink">{t("awayTitle")}</span>
            <span className="block break-words text-small text-ink-2" data-testid="away-state">
              {mine.away_until ? t("awayOn", { date: dayMonth(mine.away_until, locale) }) : t("awayOff")}
            </span>
          </span>
          <ChevronRight className="size-5 shrink-0 text-ink-3" aria-hidden />
        </Link>
      </main>
    </>
  );
}

export default withWords("app/host/catalog/page", CatalogPage);
