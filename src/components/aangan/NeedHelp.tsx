import { whatsappMessaging } from "@/lib/adapters/messaging";
import { normalizeIndianMobile } from "@/lib/rules/links";
import { SUPPORT_EMAIL } from "@/lib/society";
import { getTranslations } from "next-intl/server";
import { HelpSheetButton } from "./HelpSheetButton";

/**
 * S9c V-3: one "Need help?" button (Home, Profile) → a small sheet with two choices: WhatsApp Aditya · Email us.
 * Replaces the "Need help? WhatsApp Aditya" button + the "Or email us: …" line. Complaints pages keep their email
 * (a legal contact route in the Terms).
 */
export async function NeedHelp({ className, asRow }: { className?: string; asRow?: boolean }) {
  const t = await getTranslations("help");
  const phone = normalizeIndianMobile(process.env.NEXT_PUBLIC_HELP_WHATSAPP ?? "");
  return <HelpSheetButton className={className} asRow={asRow} whatsappHref={whatsappMessaging.whatsappLink(t("prefill"), phone)} email={SUPPORT_EMAIL} write={false} />;
}
