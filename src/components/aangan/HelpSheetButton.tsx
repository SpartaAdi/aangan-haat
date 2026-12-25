"use client";

import { ChevronRight, LifeBuoy, Mail, MessageCircle, PenLine } from "lucide-react";
import { useTranslations } from "next-intl";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useState } from "react";
import { cn } from "@/lib/utils";

// Vaul loads on the first tap, keeping Your page under the 170 KB budget.
const BottomSheet = dynamic(() => import("./BottomSheet").then((m) => m.BottomSheet), { ssr: false });

// S9d: starts downloading when the button is pressed, never on load.
const loadSheet = () => import("./BottomSheet");

const row = "pressable flex min-h-[52px] w-full items-center gap-3 rounded-card px-4 py-3 text-left text-body font-semibold";

/**
 * One way into help (Aditya, 4 Dec): "Need help?" opens a sheet with the three ways to reach Aangan,
 * WhatsApp first. Replaces the separate Ask Aangan / WhatsApp / email buttons on Your page.
 * S9c V-3: Home and Profile use it with `write={false}`: two choices, WhatsApp Aditya · Email us.
 */
export function HelpSheetButton({ whatsappHref, email, className, write = true, asRow = false }: { whatsappHref: string; email: string; className?: string; /** One line of a list (host More), not a button. */ asRow?: boolean; /** Show "Write to Aangan in the app" (Your page). */ write?: boolean }) {
  const t = useTranslations("help");
  const [open, setOpen] = useState<boolean | null>(null); // null = never opened: sheet code not loaded yet
  // S9d · preload on intent: pressing starts the download, then the sheet is mounted closed so the tap only opens it.
  const warmSheet = () => void loadSheet().then(() => setOpen((o) => o ?? false), () => {});
  return (
    <>
      <button
        onPointerDown={warmSheet}
        type="button"
        onClick={() => setOpen(true)}
        data-testid="need-help"
        data-help
        className={
          asRow
            ? "pressable flex min-h-15 w-full items-center gap-3 py-2.5 text-left text-ink"
            : cn("pressable inline-flex min-h-11 items-center justify-center gap-2 rounded-card border-[1.5px] border-line bg-surface px-4 py-2 text-body font-semibold text-ink", className)
        }
      >
        <LifeBuoy className={asRow ? "size-5.5 shrink-0 text-brand" : "size-5 shrink-0"} aria-hidden />
        <span className={asRow ? "min-w-0 flex-1 break-words text-body-strong" : "break-words"}>{t("needHelp")}</span>
        {asRow && <ChevronRight className="size-5 shrink-0 text-ink-3" aria-hidden />}
      </button>
      {open !== null && (
        <BottomSheet open={open} onOpenChange={setOpen} title={t("sheetTitle")} description={t("sheetBody")}>
          <div className="pb-safe space-y-2" data-testid="help-sheet">
            <a href={whatsappHref} target="_blank" rel="noopener noreferrer" className={cn(row, "bg-whatsapp text-white")} data-testid="help-whatsapp">
              <MessageCircle className="size-5 shrink-0" aria-hidden />
              <span className="break-words">{t("whatsapp")}</span>
            </a>
            {write && (
            <Link href="/profile/help#ask" prefetch={false} className={cn(row, "border-[1.5px] border-brand/30 bg-brand-tint text-brand")} data-testid="ask-aangan">
              <PenLine className="size-5 shrink-0" aria-hidden />
              <span className="break-words">{t("write")}</span>
            </Link>
            )}
            <a href={`mailto:${email}`} className={cn(row, "text-brand")} data-testid="help-email">
              <Mail className="size-5 shrink-0" aria-hidden />
              {write ? (
                <span className="min-w-0 break-all">{t("emailTo", { email })}</span>
              ) : (
                <span className="min-w-0">
                  <span className="block break-words">{t("emailUs")}</span>
                  <span className="block break-all text-small font-medium text-ink-2">{email}</span>
                </span>
              )}
            </a>
          </div>
        </BottomSheet>
      )}
    </>
  );
}
