import { DateField } from "@/components/aangan/DateField";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import { TopBar } from "@/components/aangan/TopBar";
import { Button } from "@/components/ui/button";
import { addDays, indiaToday } from "@/lib/attendance/rules";
import { loadMenu, loadRegulars } from "@/lib/food/load";
import { chosenFoodPage } from "@/lib/food/page";
import { rupees } from "@/lib/food/rules";
import { TOWERS } from "@/lib/society";
import { cn } from "@/lib/utils";
import { addFoodOrder } from "../../actions";
import { Back, Problem, card, input, label } from "../../ui";

export const metadata = { title: "Add order" };
export const dynamic = "force-dynamic";

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const ERR = { items: "errOrderItems", name: "errOrderName", tower: "errOrderTower", flat: "errOrderFlat", save: "errGeneric" } as const;

/**
 * S11a Part D · log an order she got on WhatsApp: first name + tower (typed, not linked to an account: Q4), flat
 * optional and seen only by her, quantities from her menu, pickup date. One screen, one Save.
 */
export default async function NewOrderPage({ searchParams }: { searchParams: Promise<{ d?: string; e?: string; r?: string }> }) {
  const { supabase, page } = await chosenFoodPage("/host/food/orders/new");
  const [t, to, menu, sp] = await Promise.all([getTranslations("food"), getTranslations("orders"), loadMenu(supabase, page.id), searchParams]);
  if (!menu.length) redirect("/host/food/menu");
  const today = indiaToday();
  const day = sp.d && DAY.test(sp.d) ? sp.d : today;
  const known = await loadRegulars(supabase, page.id, today, menu);
  // ★9: one tap on a name fills the form in as last time. Nothing is saved until she taps Save.
  const last = known.find((r) => r.id === sp.r) ?? null;
  const err = sp.e && sp.e in ERR ? t(ERR[sp.e as keyof typeof ERR]) : null;
  const items = [...menu].sort((a, b) => Number(b.on) - Number(a.on));
  return (
    <>
      <TopBar main title={t("logOrder")} start={<Back href={`/host/food/orders?d=${day}`} />} />
      <main className="step-enter mx-auto max-w-lg space-y-4 px-4 pt-2 pb-12">
        <Problem text={err} />
        {known.length > 0 && (
          <nav className="space-y-2" aria-labelledby="regulars-h" data-testid="regulars">
            <p id="regulars-h" className={label}>{to("regulars")}</p>
            <ul className="flex flex-wrap gap-2">
              {known.map((r) => (
                <li key={r.id} className="min-w-0 max-w-full">
                  <Link
                    href={`/host/food/orders/new?d=${day}&r=${r.id}`}
                    replace
                    scroll={false}
                    prefetch={false}
                    aria-current={r === last ? "true" : undefined}
                    className={cn("pressable flex min-h-11 max-w-full flex-col justify-center rounded-card px-3 py-1.5", r === last ? "bg-brand text-white" : "bg-brand-tint text-lead-ink")}
                    data-testid="regular"
                  >
                    <span className="break-words text-body font-bold">{r.name}</span>
                    <span className={cn("line-clamp-1 text-small", r === last ? "text-lead-sub" : "text-ink-2")}>{r.what}</span>
                  </Link>
                </li>
              ))}
            </ul>
            <p role="status" className="text-small text-ink-2">{last ? to("filled") : to("regularNote")}</p>
          </nav>
        )}
        {/* The key starts a fresh form when a name is tapped: the boxes themselves are never controlled by script. */}
        <form key={last?.id ?? "new"} action={addFoodOrder} className="space-y-4" data-testid="order-form">
          <input type="hidden" name="page" value={page.id} />
          <div className="grid grid-cols-[1fr_auto] gap-3">
            <div className="space-y-1.5">
              <label htmlFor="name" className={label}>{t("customerName")}</label>
              <input id="name" name="name" className={input} maxLength={40} autoComplete="off" required defaultValue={last?.name} />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="tower" className={label}>{t("customerTower")}</label>
              <select id="tower" name="tower" className={`${input} w-24`} required defaultValue={last?.tower ?? ""}>
                <option value="" disabled>
                  –
                </option>
                {TOWERS.map((tw) => (
                  <option key={tw} value={tw}>
                    {tw}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="flat" className={label}>{t("customerFlat")}</label>
            <input id="flat" name="flat" className={input} inputMode="numeric" pattern="[0-9]{2,4}" maxLength={4} autoComplete="off" defaultValue={last?.flat ?? undefined} />
          </div>

          <ul className={`${card} divide-y divide-line py-1`} data-testid="order-items">
            {items.map((m) => (
              <li key={m.id} className="flex items-center gap-3 py-2">
                <input type="hidden" name="item" value={m.id} />
                <label htmlFor={`qty_${m.id}`} className="min-w-0 flex-1">
                  <span className="block break-words text-body text-ink">{m.name}</span>
                  <span className="block text-small text-ink-2">
                    {rupees(m.price)}
                    {m.unit ? ` · ${m.unit}` : ""}
                    {!m.on ? ` · ${t("off")}` : ""}
                  </span>
                </label>
                <input
                  id={`qty_${m.id}`}
                  name={`qty_${m.id}`}
                  aria-label={t("qtyOf", { name: m.name })}
                  className="min-h-11 w-20 rounded-chip border-[1.5px] border-field bg-surface px-2 text-center text-body text-ink tabular-nums outline-none focus:border-brand"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={99}
                  placeholder="0"
                  defaultValue={last?.qty[m.id]}
                  data-testid="order-qty"
                />
              </li>
            ))}
          </ul>

          <div className="grid grid-cols-2 gap-3">
            <DateField id="pickup_on" name="pickup_on" label={t("pickupDate")} labelClassName={label} defaultValue={day} min={addDays(today, -7)} max={addDays(today, 60)} required />
            <div className="space-y-1.5">
              <label htmlFor="pickup_note" className={label}>{t("pickupTime")}</label>
              <input id="pickup_note" name="pickup_note" className={input} maxLength={40} placeholder={t("pickupTimeHint")} defaultValue={last?.pickup_note ?? undefined} />
            </div>
          </div>
          <Button type="submit" data-testid="save-order">{t("saveOrder")}</Button>
        </form>
      </main>
    </>
  );
}
