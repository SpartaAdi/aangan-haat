"use client";

import { Mail, MessageCircle, PenLine } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { BottomSheet } from "./BottomSheet";

const row = "pressable flex min-h-[52px] w-full items-center gap-3 rounded-card px-4 py-3 text-left text-body font-semibold";

/** The ways to reach Aangan, WhatsApp first. Loaded with the tap on "Need help?" (R3b), so no screen carries it. */
export function HelpSheet({ open, onOpenChange, whatsappHref, email, write }: { open: boolean; onOpenChange: (o: boolean) => void; whatsappHref: string; email: string; write: boolean }) {
  const t = useTranslations("help");
  return (
    <BottomSheet open={open} onOpenChange={onOpenChange} title={t("sheetTitle")} description={t("sheetBody")}>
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
  );
}
