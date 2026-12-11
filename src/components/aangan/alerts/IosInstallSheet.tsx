"use client";

import { Check, Share, SquarePlus } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { BottomSheet } from "../BottomSheet";

/** The 3-step "Add to Home Screen" sheet for iPhone Safari (S1). Shared by the install button and the alerts card. */
export function IosInstallSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const t = useTranslations("install");
  return (
    <BottomSheet open={open} onOpenChange={onOpenChange} title={t("iosTitle")} footer={<Button onClick={() => onOpenChange(false)}>{t("iosDone")}</Button>}>
      <ol className="space-y-4" data-testid="ios-install-steps">
        {[
          { icon: <Share aria-hidden />, text: t("iosStep1") },
          { icon: <SquarePlus aria-hidden />, text: t("iosStep2") },
          { icon: <Check aria-hidden />, text: t("iosStep3") },
        ].map((s, i) => (
          <li key={i} className="flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-chip bg-brand-tint text-brand [&_svg]:size-5">{s.icon}</span>
            <span className="pt-2 text-body text-ink">{s.text}</span>
          </li>
        ))}
      </ol>
    </BottomSheet>
  );
}
