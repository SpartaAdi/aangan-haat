import { ChevronRight, Star } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { ratePath } from "@/lib/trust/rules";

/** S13e · One row on the parent's class page, only once they may rate (the database says so; no hint before). */
export async function RateRow({ row, enrollment }: { row: { code: string; rated: boolean } | null; enrollment: string }) {
  if (!row) return null;
  const t = await getTranslations("trust");
  return (
    <Link href={ratePath(row.code, enrollment)} prefetch={false} className="pressable flex min-h-14 items-center gap-3 rounded-card bg-surface p-4 shadow-card" data-testid="rate-row">
      <Star className="size-5 shrink-0 text-brand" aria-hidden />
      <span className="min-w-0 flex-1 break-words text-body font-semibold text-ink">{row.rated ? t("change") : t("rate")}</span>
      <ChevronRight className="size-5 shrink-0 text-ink-3" aria-hidden />
    </Link>
  );
}
