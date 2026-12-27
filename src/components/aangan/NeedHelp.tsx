import { ChevronRight, LifeBuoy } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { whatsappMessaging } from "@/lib/adapters/messaging";
import { normalizeIndianMobile } from "@/lib/rules/links";
import { SUPPORT_EMAIL } from "@/lib/society";
import { cn } from "@/lib/utils";
import { HelpSheetButton } from "./HelpSheetButton";

/**
 * S9c V-3: one "Need help?" button (Home, Profile) → a small sheet with two choices: WhatsApp Aditya · Email us.
 * Replaces the "Need help? WhatsApp Aditya" button + the "Or email us: …" line. Complaints pages keep their email
 * (a legal contact route in the Terms). `write`: Your page also offers "Write to Aangan in the app".
 */
export async function NeedHelp({ className, asRow = false, write = false }: { className?: string; /** One line of a list (Profile, host More), not a button. */ asRow?: boolean; write?: boolean }) {
  const t = await getTranslations("help");
  const phone = normalizeIndianMobile(process.env.NEXT_PUBLIC_HELP_WHATSAPP ?? "");
  return (
    <HelpSheetButton
      whatsappHref={whatsappMessaging.whatsappLink(t("prefill"), phone)}
      email={SUPPORT_EMAIL}
      write={write}
      className={
        asRow
          ? "pressable flex min-h-15 w-full items-center gap-3 py-2.5 text-left text-ink"
          : cn("pressable inline-flex min-h-11 items-center justify-center gap-2 rounded-card border-[1.5px] border-line bg-surface px-4 py-2 text-body font-semibold text-ink", className)
      }
    >
      <LifeBuoy className={asRow ? "size-5.5 shrink-0 text-brand" : "size-5 shrink-0"} aria-hidden />
      <span className={asRow ? "min-w-0 flex-1 break-words text-body-strong" : "break-words"}>{t("needHelp")}</span>
      {asRow && <ChevronRight className="size-5 shrink-0 text-ink-3" aria-hidden />}
    </HelpSheetButton>
  );
}
