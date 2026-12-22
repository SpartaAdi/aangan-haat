import { getTranslations } from "next-intl/server";
import Link from "next/link";
import type { Asking } from "@/lib/discovery/load";

/** Terms neighbours asked for, with real counts (search panel, Home's search box, Ideas). S13f: "3 or more from Tower B2". */
export async function AskingTerms({ asking }: { asking: Asking[] }) {
  const t = await getTranslations("discover");
  return (
    <ul className="mt-1.5 flex flex-wrap gap-2" data-testid="asking-terms">
      {asking.map(({ term, n, tower }) => (
        <li key={term} className="max-w-full">
          <Link href={`/search?q=${encodeURIComponent(t(`terms.${term}`))}`} prefetch={false} className={`pressable inline-flex min-h-11 max-w-full flex-col items-start justify-center bg-brand-tint px-3 text-small font-semibold text-brand ${tower ? "rounded-card py-1.5" : "rounded-pill"}`}>
            <span className="min-w-0 break-words">{t("askingTerm", { term: t(`terms.${term}`), n })}</span>
            {tower && <span className="min-w-0 break-words font-normal" data-testid="asking-tower">{t("askingTower", { code: tower })}</span>}
          </Link>
        </li>
      ))}
    </ul>
  );
}
