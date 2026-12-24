import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type Option<V extends string> = { value: V; label: ReactNode; lang?: string };

/** Two or three choices side by side, one always on. The chosen one is a white key on a light violet track. */
export function Segmented<V extends string>({ label, value, onChange, options, className }: { label: string; value: V; onChange: (value: V) => void; options: Option<V>[]; className?: string }) {
  return (
    <div role="group" aria-label={label} className={className}>
      <p aria-hidden className="mb-1.5 text-body font-semibold text-ink">{label}</p>
      <div className="flex gap-1 rounded-card bg-brand-tint p-1">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            lang={o.lang}
            aria-pressed={o.value === value}
            onClick={() => onChange(o.value)}
            className={cn("pressable min-h-12 min-w-0 flex-1 rounded-chip px-2 text-body font-bold break-words", o.value === value ? "bg-surface text-ink shadow-lead" : "text-ink-2")}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}
