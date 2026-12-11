"use client";

import { Copy, MessageCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import { whatsappMessaging } from "@/lib/adapters/messaging";
import { copyText } from "@/lib/clipboard";
import { notify } from "@/lib/toast";

/**
 * S7d: the note a host can send parents herself when she closes a page. Aangan never messages parents (no
 * notification system); Copy + Share to WhatsApp, Locked rule 3. The text is already in her language.
 */
export function CloseNote({ text }: { text: string }) {
  const t = useTranslations("myPages");
  const copy = async () => void notify((await copyText(text)) ? t("closeNoteCopied") : t("closeNoteCopyFailed"));
  return (
    <section className="space-y-2 rounded-card bg-bg p-3" data-testid="close-note">
      <h3 className="text-body font-semibold text-ink">{t("closeNoteTitle")}</h3>
      <p className="whitespace-pre-line break-words rounded-chip bg-surface p-3 text-body text-ink select-text" data-testid="close-note-text">
        {text}
      </p>
      <div className="grid grid-cols-1 gap-2">
        <a
          href={whatsappMessaging.whatsappLink(text)}
          target="_blank"
          rel="noopener noreferrer"
          className="pressable inline-flex min-h-11 items-center justify-center gap-2 rounded-card bg-whatsapp px-3 py-2 text-body font-semibold text-white"
          data-testid="close-note-wa"
        >
          <MessageCircle className="size-5 shrink-0" aria-hidden />
          {t("closeNoteWa")}
        </a>
        <button
          type="button"
          onClick={() => void copy()}
          className="pressable inline-flex min-h-11 items-center justify-center gap-2 rounded-card border-[1.5px] border-brand bg-surface px-3 py-2 text-body font-semibold text-brand"
          data-testid="close-note-copy"
        >
          <Copy className="size-4 shrink-0" aria-hidden />
          {t("closeNoteCopy")}
        </button>
      </div>
    </section>
  );
}
