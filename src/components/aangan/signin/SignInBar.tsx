import { ArrowLeft } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { LangToggle } from "../LangToggle";

/** Top bar for sign-in steps: back (optional), title, LangToggle. */
export async function SignInBar({ backHref, title }: { backHref?: string; title?: string }) {
  const t = await getTranslations("common");
  return (
    <header className="pt-safe sticky top-0 z-20 bg-bg/90 backdrop-blur-sm">
      <div className="mx-auto flex min-h-14 max-w-lg items-center gap-2 px-4">
        {backHref && (
          <Link href={backHref} aria-label={t("back")} className="pressable -ml-2 grid size-11 shrink-0 place-items-center rounded-pill text-ink">
            <ArrowLeft className="size-6" aria-hidden />
          </Link>
        )}
        {title && <p className="min-w-0 flex-1 break-words text-body font-semibold text-ink">{title}</p>}
        <LangToggle className="ml-auto" />
      </div>
    </header>
  );
}
