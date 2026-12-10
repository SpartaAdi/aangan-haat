import { Mail } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { SUPPORT_EMAIL } from "@/lib/society";
import { cn } from "@/lib/utils";

/** "Or email us: aanganhaat.app@gmail.com" — the one Aangan contact address (ARCHITECTURE.md §8a). */
export async function SupportEmail({ className }: { className?: string }) {
  const t = await getTranslations("help");
  // Keep the address on one line (it broke after "@" in Hindi + Bigger text, S7b audit); the words around it may wrap.
  const MARK = "\u2063";
  const [before = "", after = ""] = t("email", { email: MARK }).split(MARK);
  return (
    <p className={cn("flex items-center justify-center gap-2 text-small text-ink-2", className)}>
      <Mail className="size-4 shrink-0" aria-hidden />
      <a href={`mailto:${SUPPORT_EMAIL}`} className="inline-block py-3 font-semibold text-brand underline underline-offset-4">
        {before}
        <span className="whitespace-nowrap">{SUPPORT_EMAIL}</span>
        {after}
      </a>
    </p>
  );
}
