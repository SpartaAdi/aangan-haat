import { Mail } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { SUPPORT_EMAIL } from "@/lib/society";
import { cn } from "@/lib/utils";

/** "Or email us: aanganhaat.app@gmail.com" — the one Aangan contact address (ARCHITECTURE.md §8a). */
export async function SupportEmail({ className }: { className?: string }) {
  const t = await getTranslations("help");
  return (
    <p className={cn("flex items-center justify-center gap-2 text-small text-ink-2", className)}>
      <Mail className="size-4 shrink-0" aria-hidden />
      <a href={`mailto:${SUPPORT_EMAIL}`} className="inline-flex min-h-11 items-center break-all font-semibold text-brand underline underline-offset-4">
        {t("email", { email: SUPPORT_EMAIL })}
      </a>
    </p>
  );
}
