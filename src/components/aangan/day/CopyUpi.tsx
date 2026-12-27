"use client";

import type { ReactNode } from "react";
import { copyText } from "@/lib/clipboard";
import { notify } from "@/lib/toast";

export function CopyUpi({ upi, copied, children }: { upi: string; copied: string; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={async () => {
        if (await copyText(upi)) void notify(copied);
      }}
      className="pressable inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-2 text-body font-semibold text-brand underline underline-offset-4"
      data-testid="parent-copy-upi"
    >
      {children}
    </button>
  );
}
