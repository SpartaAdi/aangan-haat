import { ArrowLeft } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";

/** Top-bar back arrow to Today (attendance is a full screen, no bottom bar). */
export async function BackToToday({ href = "/host/today", label }: { href?: string; label?: "back" | "tellBack" }) {
  const t = await getTranslations("attendance");
  return (
    <Link href={href} prefetch={false} aria-label={t(label ?? "back")} className="pressable -ml-2 grid size-11 shrink-0 place-items-center rounded-pill text-ink" data-testid="back">
      <ArrowLeft className="size-6" aria-hidden />
    </Link>
  );
}
