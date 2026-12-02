import { ArrowLeft } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";

/** Top-bar back arrow to /host (every checklist screen returns there). */
export async function BackToPage() {
  const t = await getTranslations("page");
  return (
    <Link href="/host" prefetch={false} aria-label={t("back")} className="pressable -ml-2 grid size-11 shrink-0 place-items-center rounded-pill text-ink">
      <ArrowLeft className="size-6" aria-hidden />
    </Link>
  );
}
