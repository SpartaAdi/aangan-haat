import { ArrowLeft } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";

/** Top-bar back arrow on a batch's screens: to Students unless told otherwise. */
export async function BackToBatches({ href = "/host/students" }: { href?: string }) {
  const t = await getTranslations("roster");
  return (
    <Link href={href} prefetch={false} aria-label={t("back")} className="pressable -ml-2 grid size-11 shrink-0 place-items-center rounded-pill text-ink">
      <ArrowLeft className="size-6" aria-hidden />
    </Link>
  );
}
