"use client";

import { Copy, Minus, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useState, useTransition } from "react";
import { foodOrderLink } from "@/app/p/actions";
import { BottomSheet } from "@/components/aangan/BottomSheet";
import { copyText } from "@/lib/clipboard";
import { requestMessage, requestTotal, type Serves } from "@/lib/catalog/rules";
import { rupees } from "@/lib/food/rules";
import { cn } from "@/lib/utils";

export type RequestItem = { id: string; name: string; price: number; unit: string | null; stock: number | null; lead: number | null };

export type CatalogRequestSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  kind: "service" | "made";
  code: string;
  page: string;
  host: string;
  items: RequestItem[];
  /** Services: where she works (her home in Tower X, and/or yours). */
  serves: Serves[];
  tower: string | null;
  /** The resident's own flat from their profile ("B2-102"). They can change it. */
  flat: string;
  /** India today (YYYY-MM-DD), the earliest preferred date. */
  today: string;
};

const field = "block min-h-[52px] w-full rounded-chip border-[1.5px] border-ink-3/40 bg-surface px-3 text-body text-ink outline-none focus:border-brand";
const step = "pressable grid size-11 shrink-0 place-items-center rounded-pill border-[1.5px] border-brand/40 text-brand disabled:opacity-40";
const chip = "pressable inline-flex min-h-11 items-center rounded-chip border-[1.5px] px-3 text-body font-semibold";

/**
 * S11b Part 4 · pick items + quantity, preferred date (services), at her home / at yours, your flat → WhatsApp opens
 * to the host's own number with everything typed out. Nothing is stored on the server (Q2). Copy is always there.
 */
export function CatalogRequestSheet(p: CatalogRequestSheetProps) {
  const t = useTranslations("catalog");
  const tf = useTranslations("food");
  const tp = useTranslations("pub");
  const [qty, setQty] = useState<Record<string, number>>({});
  const [date, setDate] = useState("");
  const [where, setWhere] = useState<Serves | null>(p.serves.length === 1 ? p.serves[0]! : null);
  const [flat, setFlat] = useState(p.flat);
  const [note, setNote] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [pending, start] = useTransition();
  const service = p.kind === "service";

  const lines = useMemo(() => p.items.map((i) => ({ name: i.name, unit: i.unit, price: i.price, qty: qty[i.id] ?? 0 })).filter((l) => l.qty > 0), [p.items, qty]);
  const placeText = (w: Serves) => (w === "home" ? (p.tower ? t("placeHer", { name: p.host, tower: p.tower }) : t("placeHerNoTower", { name: p.host })) : t("placeMine"));

  const text = (): string | null => {
    const from = flat.trim();
    if (!lines.length) return (setProblem(t("reqNothing", { kind: p.kind })), null);
    if (service && p.serves.length > 1 && !where) return (setProblem(t("reqWhere")), null);
    if (!from) return (setProblem(tf("needFlat")), null);
    setProblem(null);
    const day = date ? new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`)) : null;
    return requestMessage({
      hello: t("reqHello", { kind: p.kind, name: p.host, page: p.page }),
      lines,
      totalLabel: tf("total"),
      date: service ? day : null,
      dateLabel: t("reqDateL"),
      place: service && where ? placeText(where) : null,
      placeLabel: t("reqPlaceL"),
      fromLabel: tf("from"),
      from,
      note,
      footer: tf("footer"),
    });
  };

  const send = () => {
    const msg = text();
    if (!msg) return;
    start(async () => {
      // The same lookup as food orders: the host's own number, fetched on tap; nothing is written.
      const r = await foodOrderLink(p.code, msg);
      if (!r.ok) return setProblem(r.problem === "busy" ? tp("busy") : tp("unavailable"));
      // location.assign, not window.open: iPhone Safari blocks pop-ups opened after an await.
      window.location.assign(r.href);
    });
  };

  const copy = () => {
    const msg = text();
    if (msg) void copyText(msg).then(setCopied);
  };

  const total = requestTotal(lines);
  const footer = (
    <div className="space-y-2">
      {problem && (
        <p role="alert" className="text-center text-small font-semibold text-danger" data-testid="req-problem">
          {problem}
        </p>
      )}
      <button type="button" onClick={send} disabled={pending} aria-busy={pending} className="pressable inline-flex min-h-[52px] w-full items-center justify-center rounded-card bg-whatsapp px-5 py-3 text-body font-semibold text-white shadow-card disabled:opacity-60" data-testid="req-send">
        {tf("openWhatsapp")}
        {lines.length > 0 && <span className="ms-1 tabular-nums">· {rupees(total)}</span>}
      </button>
      <button type="button" onClick={copy} className="pressable inline-flex min-h-11 w-full items-center justify-center gap-2 text-body font-semibold text-brand" data-testid="req-copy">
        <Copy className="size-4" aria-hidden />
        {copied ? tf("copied") : t("reqCopy", { kind: p.kind })}
      </button>
    </div>
  );

  return (
    <BottomSheet open={p.open} onOpenChange={p.onOpenChange} title={t("reqTitle", { kind: p.kind })} description={t("reqNote", { name: p.host })} footer={footer}>
      <div className="space-y-5 pb-2" data-testid="req-sheet">
        <ul className="divide-y divide-line">
          {p.items.map((i) => {
            const n = qty[i.id] ?? 0;
            const cap = i.stock ?? 99;
            return (
              <li key={i.id} className="flex items-center gap-3 py-3" data-testid="req-item">
                <span className="min-w-0 flex-1">
                  <span className="block break-words text-body text-ink">{i.name}</span>
                  <span className="block text-small text-ink-2">
                    {rupees(i.price)}
                    {i.unit ? ` · ${i.unit}` : ""}
                    {i.stock !== null ? ` · ${t("inStock", { n: i.stock })}` : i.lead !== null ? ` · ${t("readyIn", { n: i.lead })}` : ""}
                  </span>
                </span>
                <button type="button" className={step} aria-label={tf("less", { name: i.name })} disabled={n === 0} onClick={() => setQty((q) => ({ ...q, [i.id]: Math.max(0, n - 1) }))} data-testid="req-less">
                  <Minus className="size-5" aria-hidden />
                </button>
                <span className="w-6 text-center font-display text-h2 tabular-nums text-ink" aria-live="polite" data-testid="req-qty">
                  {n}
                </span>
                <button type="button" className={step} aria-label={tf("more", { name: i.name })} disabled={n >= Math.min(cap, 99)} onClick={() => setQty((q) => ({ ...q, [i.id]: n + 1 }))} data-testid="req-more">
                  <Plus className="size-5" aria-hidden />
                </button>
              </li>
            );
          })}
        </ul>
        {service && (
          <label className="block space-y-1.5">
            <span className="block text-body-strong text-ink">{t("reqDate")}</span>
            <input type="date" className={field} value={date} min={p.today} onChange={(e) => setDate(e.target.value)} data-testid="req-date" />
          </label>
        )}
        {service && p.serves.length > 1 && (
          <fieldset className="space-y-1.5">
            <legend className="block text-body-strong text-ink">{t("reqPlaceL")}</legend>
            <div className="flex flex-wrap gap-2">
              {p.serves.map((w) => (
                <button
                  key={w}
                  type="button"
                  aria-pressed={where === w}
                  onClick={() => setWhere(w)}
                  className={cn(chip, where === w ? "border-brand bg-brand-tint text-brand" : "border-ink-3/40 bg-surface text-ink")}
                  data-testid={`req-where-${w}`}
                >
                  {placeText(w)}
                </button>
              ))}
            </div>
          </fieldset>
        )}
        <label className="block space-y-1.5">
          <span className="block text-body-strong text-ink">{tf("yourFlat")}</span>
          <input className={field} value={flat} onChange={(e) => setFlat(e.target.value)} maxLength={12} placeholder={tf("yourFlatHint")} autoComplete="off" data-testid="req-flat" />
        </label>
        <label className="block space-y-1.5">
          <span className="block text-body-strong text-ink">{t("reqNoteL")}</span>
          <input className={field} value={note} onChange={(e) => setNote(e.target.value)} maxLength={120} data-testid="req-note" />
        </label>
        <p className="text-small text-ink-3">{tf("notStored")}</p>
      </div>
    </BottomSheet>
  );
}
