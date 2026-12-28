"use client";

import { Minus, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { Chip } from "@/components/aangan/Chip";
import { Ask, boxClass } from "@/components/aangan/onboarding/SetupParts";
import { ALLERGENS } from "@/lib/food/rules";
import { TIME_OPTIONS, timeRange } from "@/lib/host/timings";
import type { BusinessType } from "@/lib/onboarding/catalog";
import { AGES, CYCLES, SEATS_MAX, endOf, firstNeeds, hourLater, type FirstNeed, type SetupFirst } from "@/lib/onboarding/setup";
import { cn } from "@/lib/utils";

const STARTS = ["16:00", "17:00", "18:00", "19:00"];

/**
 * R4a · screen 3: the first batch of a class, or the first thing on the list. Only what a neighbour needs to see and the
 * database needs to hold; the full forms (names, units, notes, two age groups, weekday times) stay where they are.
 * `tried`: Next was tapped, so what is missing is named at its box. A text box is checked when it is left.
 */
export function First({ type, value: v, onChange, tried, refused }: { type: BusinessType; value: SetupFirst; onChange: (patch: Partial<SetupFirst>) => void; tried: boolean; /** A word this page can't have, said in words. */ refused?: string | null }) {
  const t = useTranslations("setup");
  const tr = useTranslations("roster");
  const tw = useTranslations("when");
  const tf = useTranslations("food");
  const tc = useTranslations("catalog");
  const ids = useId();
  const [left, setLeft] = useState<Record<string, boolean>>({});
  const [other, setOther] = useState(!!v.start && !STARTS.includes(v.start));
  const missing = firstNeeds(type, v);

  const words = (n: FirstNeed) => (n === "mark" ? tf("errMark") : n === "allergens" ? tf("errAllergens") : n === "eggmark" ? tf("errEggMark") : n === "mode" ? tc("errMode") : t(`need.${n}`));
  const say = (n: FirstNeed) => (tried && missing === n ? words(n) : null);

  const priceNeed = type === "class" ? "fee" : "price";
  // Is the number itself wrong? Asked of a copy where everything else is answered.
  const priceWrong = firstNeeds(type === "class" ? "class" : "service", { ...v, days: [1], start: "16:00", ages: "adults", item: "x" }) !== null;
  const priceProblem = (left.price || (tried && missing === priceNeed)) && priceWrong ? (v.price.trim() ? t("numberOnly") : words(priceNeed)) : null;

  const price = (
    <Ask need={priceNeed} label={type === "class" ? t("fee") : tf("price")} htmlFor={`${ids}-price`} problem={priceProblem}>
      <div className="flex gap-2">
        <div className="relative min-w-0 flex-1">
          <span aria-hidden className="pointer-events-none absolute inset-y-0 left-3 grid place-items-center text-body font-semibold text-ink-2">₹</span>
          <input
            id={`${ids}-price`}
            name="price"
            value={v.price}
            inputMode={type === "class" ? "numeric" : "decimal"}
            autoComplete="off"
            maxLength={12}
            enterKeyHint="done"
            aria-invalid={!!priceProblem}
            onChange={(e) => onChange({ price: e.target.value })}
            onBlur={() => setLeft((x) => ({ ...x, price: true }))}
            className={cn(boxClass, "pl-8 tabular-nums")}
          />
        </div>
        {type === "class" && (
          <select aria-label={t("feeOften")} value={v.cycle} onChange={(e) => onChange({ cycle: e.target.value as SetupFirst["cycle"] })} className="min-h-[52px] max-w-[50%] rounded-chip border-[1.5px] border-field bg-surface pl-3 text-body text-ink" data-testid="first-cycle">
            {CYCLES.map((c) => (
              <option key={c} value={c}>
                {tr(`perCycle.${c}`)}
              </option>
            ))}
          </select>
        )}
      </div>
    </Ask>
  );

  if (type === "class") {
    const end = endOf(v);
    return (
      <div className="space-y-5">
        <Ask need="days" label={t("days")} problem={say("days")}>
          <div className="flex flex-wrap gap-2">
            {[1, 2, 3, 4, 5, 6, 7].map((d) => (
              <Chip key={d} selected={v.days.includes(d)} onSelectedChange={(on) => onChange({ days: on ? [...v.days, d].sort((a, b) => a - b) : v.days.filter((x) => x !== d) })} className="min-w-14 justify-center px-3">
                {tw(`d${d}` as "d1")}
              </Chip>
            ))}
          </div>
        </Ask>
        <Ask need="start" label={t("starts")} problem={say("start")}>
          <div className="flex flex-wrap gap-2">
            {STARTS.map((s) => (
              <Chip
                key={s}
                selected={!other && v.start === s}
                onSelectedChange={() => {
                  setOther(false);
                  onChange({ start: s, end: "" });
                }}
                className="min-w-16 justify-center px-3"
              >
                {timeRange(s)}
              </Chip>
            ))}
            <Chip selected={other} onSelectedChange={() => setOther(true)} className="px-3" data-testid="first-other-time">
              {t("otherTime")}
            </Chip>
          </div>
          {(other || v.start) && (
            <div className="time-pair mt-3">
              {other && (
                <div>
                  <label htmlFor={`${ids}-from`} className="mb-1 block text-small font-semibold text-ink-2">{t("starts")}</label>
                  <select id={`${ids}-from`} value={v.start} onChange={(e) => onChange({ start: e.target.value, end: "" })} className={boxClass}>
                    <option value="" />
                    {TIME_OPTIONS.slice(0, -1).map((o) => (
                      <option key={o} value={o}>{timeRange(o)}</option>
                    ))}
                  </select>
                </div>
              )}
              {v.start && (
                <div>
                  <label htmlFor={`${ids}-to`} className="mb-1 block text-small font-semibold text-ink-2">{t("ends")}</label>
                  <select id={`${ids}-to`} value={end} onChange={(e) => onChange({ end: e.target.value === hourLater(v.start) ? "" : e.target.value })} className={boxClass}>
                    {TIME_OPTIONS.filter((o) => o > v.start).map((o) => (
                      <option key={o} value={o}>{timeRange(o)}</option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          )}
        </Ask>
        <Ask need="ages" label={t("ages")} problem={say("ages")}>
          <div className="flex flex-wrap gap-2">
            {AGES.map((a) => (
              <Chip key={a} selected={v.ages === a} onSelectedChange={() => onChange({ ages: a })} className="px-3">
                {a === "adults" ? tr("adults") : a.replace("-", "–")}
              </Chip>
            ))}
          </div>
        </Ask>
        <Count label={t("seats")} less={t("seatsLess")} more={t("seatsMore")} value={v.seats} max={SEATS_MAX} onChange={(seats) => onChange({ seats })} />
        {price}
      </div>
    );
  }

  const itemProblem = refused ?? ((left.item || (tried && missing === "item")) && !v.item.trim() ? words("item") : null);
  return (
    <div className="space-y-5">
      <Ask need="item" label={type === "food" ? tf("itemName") : tc("itemName", { kind: type })} htmlFor={`${ids}-item`} problem={itemProblem}>
        <input
          id={`${ids}-item`}
          name="item"
          value={v.item}
          maxLength={60}
          autoComplete="off"
          enterKeyHint="next"
          placeholder={type === "food" ? tf("itemNameHint") : tc("itemNameHint", { kind: type })}
          aria-invalid={!!itemProblem}
          onChange={(e) => onChange({ item: e.target.value })}
          onBlur={() => setLeft((x) => ({ ...x, item: true }))}
          className={boxClass}
        />
      </Ask>
      {price}
      {type === "food" && (
        <>
          <Ask need="mark" label={tf("vegMark")} problem={say("mark")}>
            <div className="flex flex-wrap gap-2">
              {(["veg", "egg"] as const).map((m) => (
                <Chip key={m} selected={v.veg === m} onSelectedChange={() => onChange({ veg: m })}>
                  {tf(m)}
                </Chip>
              ))}
            </div>
          </Ask>
          <Ask need={missing === "eggmark" ? "eggmark" : "allergens"} label={tf("allergensTitle")} problem={say("allergens") ?? say("eggmark")}>
            <div className="flex flex-wrap gap-2">
              {ALLERGENS.map((a) => (
                <Chip key={a} multi selected={v.allergens.includes(a)} onSelectedChange={(on) => onChange({ allergens: on ? [...v.allergens.filter((x) => x !== "none"), a] : v.allergens.filter((x) => x !== a) })} className="px-3">
                  {tf(`allergen.${a}`)}
                </Chip>
              ))}
              <Chip multi selected={v.allergens.includes("none")} onSelectedChange={(on) => onChange({ allergens: on ? ["none"] : [] })} className="px-3">
                {tf("allergenNone")}
              </Chip>
            </div>
          </Ask>
        </>
      )}
      {type === "made" && (
        <Ask need="mode" label={tc("modeTitle")} problem={say("mode")}>
          <div className="flex flex-wrap gap-2">
            <Chip selected={v.mode === "stock"} onSelectedChange={() => onChange({ mode: "stock" })}>{tc("modeStock")}</Chip>
            <Chip selected={v.mode === "order"} onSelectedChange={() => onChange({ mode: "order" })}>{tc("modeOrder")}</Chip>
          </div>
          {v.mode && <Count className="mt-4" label={t(`count.${v.mode}`)} less={t("countLess")} more={t("countMore")} value={v.count} max={60} onChange={(count) => onChange({ count })} />}
        </Ask>
      )}
    </div>
  );
}

/** − 12 + : a number that is nearly right already. It can be typed too. */
function Count({ label, less, more, value, max, onChange, className }: { label: string; less: string; more: string; value: number; max: number; onChange: (n: number) => void; className?: string }) {
  const id = useId();
  const [typed, setTyped] = useState<string | null>(null);
  const round = "pressable grid size-13 shrink-0 place-items-center rounded-chip border-[1.5px] border-line bg-surface text-ink disabled:text-ink-3 disabled:opacity-50";
  return (
    <div className={cn("flex flex-wrap items-center justify-between gap-x-4 gap-y-2", className)}>
      <label htmlFor={id} className="text-body font-semibold text-ink">{label}</label>
      <div className="flex items-center gap-2">
        <button type="button" aria-label={less} disabled={value <= 1} onClick={() => onChange(value - 1)} className={round}>
          <Minus className="size-5" aria-hidden />
        </button>
        <input
          id={id}
          inputMode="numeric"
          autoComplete="off"
          maxLength={3}
          value={typed ?? String(value)}
          onChange={(e) => {
            const s = e.target.value.replace(/\D/g, "");
            setTyped(s);
            if (Number(s) >= 1 && Number(s) <= max) onChange(Number(s));
          }}
          onBlur={() => setTyped(null)}
          className="min-h-[52px] w-16 rounded-chip border-[1.5px] border-field bg-surface text-center text-h2 text-ink tabular-nums outline-none focus:border-brand"
        />
        <button type="button" aria-label={more} disabled={value >= max} onClick={() => onChange(value + 1)} className={round}>
          <Plus className="size-5" aria-hidden />
        </button>
      </div>
    </div>
  );
}
