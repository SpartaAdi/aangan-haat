import { Lightbulb } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";

/**
 * A-4b: the secondary "Start one yourself" link in Home's empty states and search with no results.
 * In a file of its own: beside the DemandBox it brought that form's browser code to Home (1.3 KB, 31 Dec 2026).
 */
export async function StartOwnLink() {
  const t = await getTranslations("discover");
  return (
    <Link href="/ideas" prefetch={false} className="pressable inline-flex min-h-11 items-center justify-center gap-2 text-body font-semibold text-brand underline underline-offset-4" data-testid="start-own">
      <Lightbulb className="size-5 shrink-0" aria-hidden />
      {t("startOwn")}
    </Link>
  );
}
