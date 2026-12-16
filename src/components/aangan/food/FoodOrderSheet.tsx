"use client";

import { Copy, Minus, Plus, RotateCcw } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useState, useTransition } from "react";
import { foodOrderLink } from "@/app/p/actions";
import { BottomSheet } from "@/components/aangan/BottomSheet";
import { copyText } from "@/lib/clipboard";
import { orderMessage, orderTotal, rupees } from "@/lib/food/rules";

export type SheetItem = { id: string; name: string; price: number; unit: string | null; left: number | null };

export type FoodOrderSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "order" | "custom";
  code: string;
  page: string;
  host: string;
  items: SheetItem[];
  /** The resident's own flat from their profile ("B2-102"), if they confirmed it. They can change it. */
  flat: string;
  customLabel?: string;
};

const KEY = "aangan_food_last";
type Last = { code: string; qty: Record<string, number>; pickup: string };

function readLast(code: string): Last | null {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null") as Last | null;
    return v && v.code === code && typeof v.qty === "object" ? v : null;
  } catch {
    // Storage blocked (private mode): no "Order again", nothing else changes.
    return null;
  }
}

const field = "block min-h-[52px] w-full rounded-chip border-[1.5px] border-ink-3/40 bg-surface px-3 text-body text-ink outline-none focus:border-brand";
const step = "pressable grid size-11 shrink-0 place-items-center rounded-pill border-[1.5px] border-brand/40 text-brand disabled:opacity-40";

/**
 * S11a Part C · pick quantities, pickup, your flat → WhatsApp opens with the order typed out. Nothing is stored on the
 * server; "Order again" reads the last order from this phone only (localStorage). Copy is always there (rule 3).
 */
export function FoodOrderSheet(p: FoodOrderSheetProps) {
  const t = useTranslations("food");
  const tp = useTranslations("pub");
  const [qty, setQty] = useState<Record<string, number>>({});
  const [pickup, setPickup] = useState("");
  const [flat, setFlat] = useState(p.flat);
  const [custom, setCustom] = useState({ date: "", size: "", flavour: "", note: "" });
  const [problem, setProblem] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  // The sheet only ever renders in the browser (loaded with ssr: false), so this phone's last order is read once here.
  const [last] = useState<Last | null>(() => readLast(p.code));
  const [pending, start] = useTransition();

  const lines = useMemo(() => p.items.map((i) => ({ name: i.name, unit: i.unit, price: i.price, qty: qty[i.id] ?? 0 })).filter((l) => l.qty > 0), [p.items, qty]);

  const text = (): string | null => {
    const from = flat.trim();
    if (p.mode === "order") {
      if (!lines.length) return (setProblem(t("nothingPicked")), null);
      if (!pickup.trim()) return (setProblem(t("needPickup")), null);
    }
    if (!from) return (setProblem(t("needFlat")), null);
    setProblem(null);
    if (p.mode === "custom") {
      return [
        t("customHello", { name: p.host, page: p.page }),
        "",
        ...(custom.date ? [`${t("dateL")}: ${custom.date}`] : []),
        ...(custom.size ? [`${t("sizeL")}: ${custom.size}`] : []),
        ...(custom.flavour ? [`${t("flavourL")}: ${custom.flavour}`] : []),
        ...(custom.note ? [`${t("noteL")}: ${custom.note}`] : []),
        `${t("from")}: ${from}`,
        "",
        t("footer"),
      ].join("\n");
    }
    return orderMessage({
      hello: t("orderHello", { name: p.host, page: p.page }),
      lines,
      totalLabel: t("total"),
      pickupLabel: t("pickup"),
      pickup: pickup.trim(),
      fromLabel: t("from"),
      from,
      footer: t("footer"),
    });
  };

  const send = () => {
    const msg = text();
    if (!msg) return;
    start(async () => {
      const r = await foodOrderLink(p.code, msg);
      if (!r.ok) return setProblem(r.problem === "busy" ? tp("busy") : tp("unavailable"));
      if (p.mode === "order") {
        try {
          localStorage.setItem(KEY, JSON.stringify({ code: p.code, qty, pickup: pickup.trim() } satisfies Last));
        } catch {
          // Private mode: no "Order again" next time. The order still goes.
        }
      }
      // location.assign, not window.open: iPhone Safari blocks pop-ups opened after an await.
      window.location.assign(r.href);
    });
  };

  const copy = () => {
    const msg = text();
    if (msg) void copyText(msg).then(setCopied);
  };

  const again = () => {
    if (!last) return;
    const known = new Set(p.items.map((i) => i.id));
    setQty(Object.fromEntries(Object.entries(last.qty).filter(([id, n]) => known.has(id) && Number.isInteger(n) && n > 0)));
    setPickup(last.pickup);
  };

  const footer = (
    <div className="space-y-2">
      {problem && (
        <p role="alert" className="text-center text-small font-semibold text-danger" data-testid="food-sheet-problem">
          {problem}
        </p>
      )}
      <button type="button" onClick={send} disabled={pending} aria-busy={pending} className="pressable inline-flex min-h-[52px] w-full items-center justify-center rounded-card bg-whatsapp px-5 py-3 text-body font-semibold text-white shadow-card disabled:opacity-60" data-testid="food-send">
        {p.mode === "custom" ? t("customSend") : `${t("openWhatsapp")}${lines.length ? ` · ${rupees(orderTotal(lines))}` : ""}`}
      </button>
      <button type="button" onClick={copy} className="pressable inline-flex min-h-11 w-full items-center justify-center gap-2 text-body font-semibold text-brand" data-testid="food-copy">
        <Copy className="size-4" aria-hidden />
        {copied ? t("copied") : t("copyOrder")}
      </button>
    </div>
  );

  return (
    <BottomSheet open={p.open} onOpenChange={p.onOpenChange} title={p.mode === "custom" ? t("custom") : t("sheetTitle")} description={t("pubOrderNote", { name: p.host })} footer={footer}>
      <div className="space-y-5 pb-2" data-testid="food-sheet">
        {p.mode === "order" ? (
          <>
            {last && (
              <button type="button" onClick={again} className="pressable inline-flex min-h-11 items-center gap-2 text-body font-semibold text-brand underline underline-offset-4" data-testid="food-again">
                <RotateCcw className="size-4" aria-hidden />
                {t("again")}
              </button>
            )}
            <ul className="divide-y divide-line">
              {p.items.map((i) => {
                const n = qty[i.id] ?? 0;
                const cap = i.left ?? 99;
                return (
                  <li key={i.id} className="flex items-center gap-3 py-3" data-testid="food-sheet-item">
                    <span className="min-w-0 flex-1">
                      <span className="block break-words text-body text-ink">{i.name}</span>
                      <span className="block text-small text-ink-2">
                        {rupees(i.price)}
                        {i.unit ? ` · ${i.unit}` : ""}
                        {i.left !== null ? ` · ${t("left", { n: i.left })}` : ""}
                      </span>
                    </span>
                    <button type="button" className={step} aria-label={t("less", { name: i.name })} disabled={n === 0} onClick={() => setQty((q) => ({ ...q, [i.id]: Math.max(0, n - 1) }))} data-testid="food-less">
                      <Minus className="size-5" aria-hidden />
                    </button>
                    <span className="w-6 text-center font-display text-h2 tabular-nums text-ink" aria-live="polite" data-testid="food-qty">
                      {n}
                    </span>
                    <button type="button" className={step} aria-label={t("more", { name: i.name })} disabled={n >= Math.min(cap, 99)} onClick={() => setQty((q) => ({ ...q, [i.id]: n + 1 }))} data-testid="food-more">
                      <Plus className="size-5" aria-hidden />
                    </button>
                  </li>
                );
              })}
            </ul>
            <label className="block space-y-1.5">
              <span className="block text-body-strong text-ink">{t("pickupPick")}</span>
              <input className={field} value={pickup} onChange={(e) => setPickup(e.target.value)} maxLength={40} placeholder={t("pickupHint")} data-testid="food-pickup" />
            </label>
          </>
        ) : (
          <div className="space-y-3">
            {(
              [
                ["date", t("customDate")],
                ["size", t("customSize")],
                ["flavour", t("customFlavour")],
                ["note", t("customNote")],
              ] as const
            ).map(([k, l]) => (
              <label key={k} className="block space-y-1.5">
                <span className="block text-body-strong text-ink">{l}</span>
                <input className={field} value={custom[k]} onChange={(e) => setCustom((c) => ({ ...c, [k]: e.target.value }))} maxLength={k === "note" ? 200 : 40} data-testid={`food-custom-${k}`} />
              </label>
            ))}
          </div>
        )}
        <label className="block space-y-1.5">
          <span className="block text-body-strong text-ink">{t("yourFlat")}</span>
          <input className={field} value={flat} onChange={(e) => setFlat(e.target.value)} maxLength={12} placeholder={t("yourFlatHint")} autoComplete="off" data-testid="food-flat" />
        </label>
        <p className="text-small text-ink-3">{t("notStored")}</p>
      </div>
    </BottomSheet>
  );
}
