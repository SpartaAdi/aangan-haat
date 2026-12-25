"use client";

import { Copy, MessageCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import { whatsappMessaging } from "@/lib/adapters/messaging";
import { copyText } from "@/lib/clipboard";
import type { PayItem } from "@/lib/fees/pay";
import { notify } from "@/lib/toast";

/** One ready message: WhatsApp, and Copy beside it (locked rule 3). Copy is an icon with a spoken name; a line says it worked. */
export function AskButtons({ ask, label, testId = "ask" }: { ask: NonNullable<PayItem["ask"]>; label?: string; testId?: string }) {
  const t = useTranslations("pay");
  const tm = useTranslations("message");
  return (
    <div className="flex gap-2">
      <a
        href={whatsappMessaging.whatsappLink(ask.text, ask.phone)}
        target="_blank"
        rel="noopener noreferrer"
        className="pressable inline-flex min-h-13 min-w-0 flex-1 items-center justify-center gap-2 rounded-card bg-whatsapp px-4 text-center text-body font-bold text-white"
        data-testid={`${testId}-wa`}
      >
        <MessageCircle className="size-5 shrink-0" aria-hidden />
        <span className="min-w-0 break-words">{label ?? t("remind")}</span>
      </a>
      <CopyIcon label={tm("copy")} onClick={() => void copyText(ask.text).then((ok) => notify(tm(ok ? "copied" : "copyFailed")))} testId={`${testId}-copy`} />
    </div>
  );
}

/** Copy, as a square beside a WhatsApp button. */
export function CopyIcon({ label, testId, ...rest }: { label: string; testId: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" aria-label={label} className="pressable grid min-h-13 w-13 shrink-0 place-items-center rounded-card border-[1.5px] border-line bg-surface text-ink" data-testid={testId} {...rest}>
      <Copy className="size-5" aria-hidden />
    </button>
  );
}
