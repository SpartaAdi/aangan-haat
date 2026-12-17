"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { copyText } from "@/lib/clipboard";

/** S13a · Copy one AI prompt. Copy only: Aangan calls no AI and sends the text nowhere. */
export function PromptCopy({ text, label, done, testId }: { text: string; label: string; done: string; testId: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={() => void copyText(text).then(setCopied)}
      className="pressable inline-flex min-h-11 items-center justify-center gap-2 rounded-card border-[1.5px] border-brand bg-surface px-4 text-body font-semibold text-brand"
      data-testid={testId}
    >
      {copied ? <Check className="size-5" aria-hidden /> : <Copy className="size-5" aria-hidden />}
      {copied ? done : label}
    </button>
  );
}
