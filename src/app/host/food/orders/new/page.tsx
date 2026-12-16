import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { TopBar } from "@/components/aangan/TopBar";
import { Button } from "@/components/ui/button";
import { addDays, indiaToday } from "@/lib/attendance/rules";
import { loadMenu } from "@/lib/food/load";
import { chosenFoodPage } from "@/lib/food/page";
import { rupees } from "@/lib/food/rules";
import { TOWERS } from "@/lib/society";
import { addFoodOrder } from "../../actions";
import { Back, Problem, card, input, label } from "../../ui";

export const metadata = { title: "Log an order" };
export const dynamic = "force-dynamic";

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const ERR = { items: "errOrderItems", name: "errOrderName", tower: "errOrderTower", flat: "errOrderFlat", save: "errGeneric" } as const;

/**
 * S11a Part D · log an order she got on WhatsApp: first name + tower (typed, not linked to an account: Q4), flat
 * optional and seen only by her, quantities from her menu, pickup date. One screen, one Save.
 */
export default async function NewOrderPage({ searchParams }: { searchParams: Promise<{ d?: string; e?: string }> }) {
  const { supabase, page } = await chosenFoodPage("/host/food/orders/new");
  const [t, menu, sp] = await Promise.all([getTranslations("food"), loadMenu(supabase, page.id), searchParams]);
  if (!menu.length) redirect("/host/food/menu");
  const today = indiaToday();
  const day = sp.d && DAY.test(sp.d) ? sp.d : today;
  const err = sp.e && sp.e in ERR ? t(ERR[sp.e as keyof typeof ERR]) : null;
  const items = [...menu].sort((a, b) => Number(b.on) - Number(a.on));
  return (
    <>
      <TopBar title={t("logOrder")} start={<Back href={`/host/food/orders?d=${day}`} />} />
      <main className="step-enter mx-auto max-w-lg space-y-4 px-4 pt-2 pb-12">
        <h1 className="break-words font-display text-h1 text-ink">{t("logOrder")}</h1>
        <Problem text={err} />
        <form action={addFoodOrder} className="space-y-4" data-testid="order-form">
          <input type="hidden" name="page" value={page.id} />
          <div className="grid grid-cols-[1fr_auto] gap-3">
            <div className="space-y-1.5">
              <label htmlFor="name" className={label}>{t("customerName")}</label>
              <input id="name" name="name" className={input} maxLength={40} autoComplete="off" required />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="tower" className={label}>{t("customerTower")}</label>
              <select id="tower" name="tower" className={`${input} w-24`} required defaultValue="">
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
            <input id="flat" name="flat" className={input} inputMode="numeric" pattern="[0-9]{2,4}" maxLength={4} autoComplete="off" />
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
                  className="min-h-11 w-20 rounded-chip border-[1.5px] border-ink-3/40 bg-surface px-2 text-center text-body text-ink tabular-nums outline-none focus:border-brand"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={99}
                  placeholder="0"
                  data-testid="order-qty"
                />
              </li>
            ))}
          </ul>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="pickup_on" className={label}>{t("pickupDate")}</label>
              <input id="pickup_on" name="pickup_on" type="date" className={input} defaultValue={day} min={addDays(today, -7)} max={addDays(today, 60)} required />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="pickup_note" className={label}>{t("pickupTime")}</label>
              <input id="pickup_note" name="pickup_note" className={input} maxLength={40} placeholder={t("pickupTimeHint")} />
            </div>
          </div>
          <Button type="submit" data-testid="save-order">{t("saveOrder")}</Button>
        </form>
      </main>
    </>
  );
}
