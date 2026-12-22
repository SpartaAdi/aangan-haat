import { ChevronRight, ListChecks } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { progressPath, type ProgressRowData } from "@/lib/levels/rules";

/** S13b · "{child}'s progress" on the parent's class page (server-rendered: no script). Never a count, dot or reminder. */
export async function ProgressRow({ row, enrollment }: { row: ProgressRowData | null; enrollment: string }) {
  if (!row) return null;
  const t = await getTranslations("myProgress");
  return (
    <Link href={progressPath(enrollment)} prefetch={false} className="pressable flex min-h-14 items-center gap-3 rounded-card bg-surface p-4 shadow-card" data-testid="progress-row">
      <ListChecks className="size-5 shrink-0 text-brand" aria-hidden />
      <span className="min-w-0 flex-1 break-words text-body font-semibold text-ink">{row.adult ? t("rowSelf") : row.child ? t("row", { child: row.child }) : t("rowNoName")}</span>
      <ChevronRight className="size-5 shrink-0 text-ink-3" aria-hidden />
    </Link>
  );
}
