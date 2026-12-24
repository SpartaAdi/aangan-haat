import { MessageCircle } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { whatsappMessaging } from "@/lib/adapters/messaging";
import { normalizeIndianMobile } from "@/lib/rules/links";
import { cn } from "@/lib/utils";

/**
 * "Need help? WhatsApp Aditya" (DESIGN.md §5.6). Opens WhatsApp with a pre-filled line.
 * The Aangan number comes from NEXT_PUBLIC_HELP_WHATSAPP; without it WhatsApp asks which chat.
 */
export async function HelpButton({ className, label }: { className?: string; label?: "help" | "askAangan" }) {
  const t = await getTranslations("help");
  const phone = normalizeIndianMobile(process.env.NEXT_PUBLIC_HELP_WHATSAPP ?? "");
  const href = whatsappMessaging.whatsappLink(t("prefill"), phone);
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      data-help
      className={cn(
        "pressable inline-flex min-h-11 items-center justify-center gap-2 rounded-card border-[1.5px] border-whatsapp bg-surface px-4 py-2 text-body font-semibold text-whatsapp",
        className,
      )}
    >
      <MessageCircle className="size-5 shrink-0" aria-hidden />
      <span className="break-words">{label === "askAangan" ? t("askAangan") : t("button")}</span>
    </a>
  );
}
