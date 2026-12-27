"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { BLOCKS, towersInBlock, type Block } from "@/lib/society";
import { cn } from "@/lib/utils";

/**
 * TowerPicker — two taps: big A / B, then the number grid (6 per row, ≥48px).
 * DESIGN.md §5.3. Value is a tower code like "B2" (never a flat number).
 * `open` (R4a): this block's numbers stand open from the start, so most people tap once.
 */
export function TowerPicker({ value, onChange, open = null }: { value: string | null; onChange: (tower: string | null) => void; open?: Block | null }) {
  const t = useTranslations("tower");
  const tc = useTranslations("common");
  const [block, setBlock] = useState<Block | null>(value ? (value[0] as Block) : open);

  if (value) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-card bg-brand-tint p-4">
        <p className="text-body text-ink">
          {t.rich("picked", { tower: value, b: (c) => <strong className="font-display text-h2 text-brand">{c}</strong> })}
        </p>
        <Button
          variant="ghost"
          size="md"
          onClick={() => {
            onChange(null);
            setBlock(open);
          }}
        >
          {tc("change")}
        </Button>
      </div>
    );
  }

  return (
    <div>
      <div role="radiogroup" aria-label={t("question")} className="grid grid-cols-2 gap-3">
        {(Object.keys(BLOCKS) as Block[]).map((b) => (
          <button
            key={b}
            type="button"
            role="radio"
            aria-checked={block === b}
            aria-label={t("block", { block: b })}
            onClick={() => setBlock(b)}
            className={cn(
              "pressable min-h-16 rounded-card border-[1.5px] font-display text-display",
              block === b ? "border-brand bg-brand text-white" : "border-line bg-surface text-ink shadow-card",
            )}
          >
            {b}
          </button>
        ))}
      </div>
      {block && (
        <div role="radiogroup" aria-label={t("pickNumber", { block })} className="mt-4 grid grid-cols-6 gap-2">
          {towersInBlock(block).map((code) => (
            <button
              key={code}
              type="button"
              role="radio"
              aria-checked={false}
              aria-label={code}
              onClick={() => onChange(code)}
              className="pressable min-h-12 rounded-pill border-[1.5px] border-line bg-surface text-body font-semibold text-ink"
            >
              {code.slice(1)}
            </button>
          ))}
        </div>
      )}
      <p className="mt-3 text-small text-ink-3">{t("why")}</p>
    </div>
  );
}
