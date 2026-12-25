"use client";

import { Copy } from "lucide-react";

/** Copy, as a square beside a WhatsApp button (locked rule 3). `label` is its spoken name. */
export function CopyIcon({ label, testId, ...rest }: { label: string; testId: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" aria-label={label} className="pressable grid min-h-13 w-13 shrink-0 place-items-center rounded-card border-[1.5px] border-line bg-surface text-ink" data-testid={testId} {...rest}>
      <Copy className="size-5" aria-hidden />
    </button>
  );
}
