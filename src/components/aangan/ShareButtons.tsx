"use client";

import { Copy, MessageCircle, Share2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { Fragment, useSyncExternalStore, type ReactNode } from "react";
import { whatsappMessaging } from "@/lib/adapters/messaging";
import { type OpenSource, withSource } from "@/lib/host/rules";
import { notify } from "@/lib/toast";
import { cn } from "@/lib/utils";

/**
 * Share a page link (CLAUDE.md rule 3: Copy + Share to WhatsApp on every message).
 * "Share" (the phone's own share sheet) appears only where the browser has it.
 */
const noop = () => () => {};

/**
 * `source`: page links handed out get ?s=wa (WhatsApp button, Copy and the phone's Share sheet — on iPhone
 * most WhatsApp sharing goes through the Share sheet; Aditya, 3 Dec). The page counts it, then removes
 * it. The address shown on screen stays clean.
 */
/** `quiet`: green outline instead of filled, for screens whose main button is something else (public page, S7b audit). */
/**
 * `slim` (R3a): on a host's page, where sharing comes after reading. WhatsApp with the phone's own Share beside it as a
 * sign; the address and "Copy link" on one line under it.
 */
/**
 * `onLead` (R2a): on the violet first card of My page. One white button, the phone's own Share beside it as a sign, then
 * `children` ("See it") and Copy link with an edge only.
 */
export function ShareButtons({ url, name, className, source, quiet = false, slim = false, onLead = false, children }: { url: string; name: string; className?: string; source?: OpenSource; quiet?: boolean; slim?: boolean; onLead?: boolean; children?: ReactNode }) {
  const t = useTranslations("share");
  // false on the server, the real answer in the browser (no flash, no effect).
  const canNative = useSyncExternalStore(
    noop,
    () => typeof navigator.share === "function",
    () => false,
  );
  const shared = source ? withSource(url, source) : url;
  const text = t("message", { name, url: shared });

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(shared);
    } catch {
      // Older browsers: select-and-copy fallback.
      const el = document.createElement("textarea");
      el.value = shared;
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

  const native = () => void navigator.share({ title: name, text: t("message", { name, url: "" }).trim(), url: shared }).catch(() => undefined);

  if (onLead) {
    const edge = "pressable flex min-h-[52px] items-center justify-center gap-2 rounded-card border-[1.5px] border-white/40 px-3 text-center text-body font-bold leading-tight text-white";
    return (
      <div className={cn("space-y-2", className)}>
        <div className="flex gap-2">
          <a href={whatsappMessaging.whatsappLink(text)} target="_blank" rel="noopener noreferrer" data-testid="share-whatsapp" className="pressable flex min-h-[52px] min-w-0 flex-1 items-center justify-center gap-2 rounded-card bg-surface px-4 py-3 text-center text-body font-bold leading-tight text-lead-ink">
            <MessageCircle className="size-5 shrink-0" aria-hidden />
            {t("whatsapp")}
          </a>
          {canNative && (
            <button type="button" onClick={native} aria-label={t("native")} className={cn(edge, "min-w-13 shrink-0")} data-testid="share-native">
              <Share2 className="size-5" aria-hidden />
            </button>
          )}
        </div>
        <div className="grid grid-cols-2 gap-2">
          {children}
          <button type="button" onClick={() => void copy()} data-testid="share-copy" className={cn(edge, !children && "col-span-2")}>
            {t("copy")}
          </button>
        </div>
        <p className="break-all text-small text-lead-sub" data-testid="share-url">
          {url}
        </p>
      </div>
    );
  }

  if (slim)
    return (
      <div className={className}>
        <div className="flex gap-2">
          <a href={whatsappMessaging.whatsappLink(text)} target="_blank" rel="noopener noreferrer" data-testid="share-whatsapp" className="pressable flex min-h-12 min-w-0 flex-1 items-center justify-center gap-2 rounded-card border-[1.5px] border-whatsapp bg-surface px-4 py-2 text-center text-body font-semibold text-whatsapp">
            <MessageCircle className="size-5 shrink-0" aria-hidden />
            {t("whatsapp")}
          </a>
          {canNative && (
            <button type="button" onClick={native} aria-label={t("native")} className="pressable grid min-w-13 shrink-0 place-items-center rounded-card border-[1.5px] border-line bg-surface text-ink" data-testid="share-native">
              <Share2 className="size-5" aria-hidden />
            </button>
          )}
        </div>
        <div className="mt-1 flex items-center justify-between gap-4">
          {/* Breaks after a "/", not in the middle of the page's name. */}
          <p className="min-w-0 text-small text-ink-3 [overflow-wrap:anywhere]" data-testid="share-url">
            {url.match(/[^/]+\/*/g)?.map((part) => (
              <Fragment key={part}>
                {part}
                <wbr />
              </Fragment>
            ))}
          </p>
          <button type="button" onClick={() => void copy()} data-testid="share-copy" className="pressable min-h-11 shrink-0 text-body font-semibold text-brand underline underline-offset-4">
            {t("copy")}
          </button>
        </div>
      </div>
    );

  return (
    <div className={cn("space-y-2", className)}>
      <a
        href={whatsappMessaging.whatsappLink(text)}
        target="_blank"
        rel="noopener noreferrer"
        data-testid="share-whatsapp"
        className={cn("pressable inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-card px-5 py-3 text-center text-body font-semibold", quiet ? "border-[1.5px] border-whatsapp bg-surface text-whatsapp" : "bg-whatsapp text-white")}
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
            "pressable inline-flex min-h-11 items-center justify-center gap-2 rounded-card border-[1.5px] border-line bg-surface px-3 py-2 text-body font-semibold text-ink",
            !canNative && "col-span-2",
          )}
        >
          <Copy className="size-5 shrink-0" aria-hidden />
          {t("copy")}
        </button>
        {canNative && (
          <button
            type="button"
            onClick={native}
            className="pressable inline-flex min-h-11 items-center justify-center gap-2 rounded-card border-[1.5px] border-line bg-surface px-3 py-2 text-body font-semibold text-ink"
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
