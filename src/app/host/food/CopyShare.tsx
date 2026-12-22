"use client";

import { Check, Copy, MessageCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { whatsappMessaging } from "@/lib/adapters/messaging";
import { copyText } from "@/lib/clipboard";

/** Copy + Share to WhatsApp for one ready-made message (locked rule 3). Tiny on purpose: one chunk per food screen. */
export function CopyShare({ text, testId = "food-share", phone }: { text: string; testId?: string; phone?: string }) {
  const t = useTranslations("message");
  const [done, setDone] = useState(false);
  return (
    <div className="flex flex-wrap gap-2">
      <a
        href={whatsappMessaging.whatsappLink(text, phone)}
        target="_blank"
        rel="noopener noreferrer"
        className="pressable inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-card bg-whatsapp px-4 text-body font-semibold text-white shadow-card"
        data-testid={`${testId}-wa`}
      >
        <MessageCircle className="size-5 shrink-0" aria-hidden />
        {t("share")}
      </a>
      <button
        type="button"
        onClick={() => void copyText(text).then(setDone)}
        className="pressable inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-card border-[1.5px] border-brand bg-surface px-4 text-body font-semibold text-brand"
        data-testid={`${testId}-copy`}
      >
        {done ? <Check className="size-5 shrink-0" aria-hidden /> : <Copy className="size-5 shrink-0" aria-hidden />}
        {done ? t("copied") : t("copy")}
      </button>
    </div>
  );
}
