"use client";

import { Copy, MessageCircle, Share2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useSyncExternalStore } from "react";
import { whatsappMessaging } from "@/lib/adapters/messaging";
import { notify } from "@/lib/toast";
import { cn } from "@/lib/utils";

/**
 * Share a page link (CLAUDE.md rule 3: Copy + Share to WhatsApp on every message).
 * "Share" (the phone's own share sheet) appears only where the browser has it.
 */
const noop = () => () => {};

export function ShareButtons({ url, name, className }: { url: string; name: string; className?: string }) {
  const t = useTranslations("share");
  // false on the server, the real answer in the browser (no flash, no effect).
  const canNative = useSyncExternalStore(
    noop,
    () => typeof navigator.share === "function",
    () => false,
  );
  const text = t("message", { name, url });

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // Older browsers: select-and-copy fallback.
      const el = document.createElement("textarea");
      el.value = url;
      el.setAttribute("readonly", "");
      el.style.position = "fixed";
      el.style.opacity = "0";
      document.body.appendChild(el);
      el.select();
      document.execCommand("copy");
      el.remove();
    }
    void notify(t("copied"));
  };

  return (
    <div className={cn("space-y-2", className)}>
      <a
        href={whatsappMessaging.whatsappLink(text)}
        target="_blank"
        rel="noopener noreferrer"
        data-testid="share-whatsapp"
        className="pressable inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-card bg-whatsapp px-5 py-3 text-body font-semibold text-white shadow-card"
      >
        <MessageCircle className="size-5 shrink-0" aria-hidden />
        {t("whatsapp")}
      </a>
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => void copy()}
          data-testid="share-copy"
          className={cn(
            "pressable inline-flex min-h-11 items-center justify-center gap-2 rounded-card border-[1.5px] border-brand bg-surface px-3 py-2 text-body font-semibold text-brand",
            !canNative && "col-span-2",
          )}
        >
          <Copy className="size-5 shrink-0" aria-hidden />
          {t("copy")}
        </button>
        {canNative && (
          <button
            type="button"
            onClick={() => void navigator.share({ title: name, text: t("message", { name, url: "" }).trim(), url }).catch(() => undefined)}
            className="pressable inline-flex min-h-11 items-center justify-center gap-2 rounded-card border-[1.5px] border-brand bg-surface px-3 py-2 text-body font-semibold text-brand"
          >
            <Share2 className="size-5 shrink-0" aria-hidden />
            {t("native")}
          </button>
        )}
      </div>
      <p className="break-all text-small text-ink-3" data-testid="share-url">
        {url}
      </p>
    </div>
  );
}
