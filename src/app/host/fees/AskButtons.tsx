"use client";

import { MessageCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import { CopyIcon } from "@/components/aangan/CopyIcon";
import { whatsappMessaging } from "@/lib/adapters/messaging";
import { copyText } from "@/lib/clipboard";
import type { PayItem } from "@/lib/fees/pay";
import { notify } from "@/lib/toast";
import { cn } from "@/lib/utils";

/** One ready message: WhatsApp, and Copy beside it (locked rule 3). Copy is an icon with a spoken name; a line says it worked. */
export function AskButtons({ ask, label, testId = "ask", quiet = false }: { ask: NonNullable<PayItem["ask"]>; label?: string; testId?: string; /** Something else comes first here ("Yes, received"). */ quiet?: boolean }) {
  const t = useTranslations("pay");
  const tm = useTranslations("message");
  return (
    <div className="flex gap-2">
      <a
        href={whatsappMessaging.whatsappLink(ask.text, ask.phone)}
        target="_blank"
        rel="noopener noreferrer"
        className={cn("pressable inline-flex min-h-13 min-w-0 flex-1 items-center justify-center gap-2 rounded-card px-3 text-center text-body font-bold", quiet ? "border-[1.5px] border-line bg-surface text-ink" : "bg-whatsapp text-white")}
        data-testid={`${testId}-wa`}
      >
        <MessageCircle className="size-5 shrink-0" aria-hidden />
        <span className="min-w-0 break-words">{label ?? t("remind")}</span>
      </a>
      <CopyIcon label={tm("copy")} onClick={() => void copyText(ask.text).then((ok) => notify(tm(ok ? "copied" : "copyFailed")))} testId={`${testId}-copy`} />
    </div>
  );
}
