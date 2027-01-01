import type { ReactNode } from "react";
import { getTranslations } from "next-intl/server";
import { DOT } from "@/components/aangan/Dotted";
import type { BusinessType } from "@/lib/onboarding/catalog";
import { Sign } from "./Sign";

export type SignPage = { id: string; type: BusinessType; category: string; category_other: string | null; name: string; page_code: string; location_kind: "tower" | "clubhouse"; tower: { code: string } | null };

/** The words on a sign, in the reader's language: the kind of work, and where. */
export async function signWords(page: Pick<SignPage, "category" | "category_other" | "location_kind" | "tower">) {
  const [tc, tl] = await Promise.all([getTranslations("hostCategories"), getTranslations("listing")]);
  return {
    kind: page.category === "other" ? (page.category_other ?? "") : tc(page.category as never),
    place: page.location_kind === "clubhouse" ? tl("clubhouse") : tl("tower", { code: page.tower?.code ?? "" }),
  };
}

/**
 * F2 · a host's own sign on her screens (My page, Change the name, the poster): the same board neighbours see, painted
 * from her page. `first` is her first name only, as on the public page.
 */
export async function MySign({ page, first, size, className, testId, children }: { page: SignPage; first: string; size?: "page" | "small"; className?: string; testId?: string; children?: ReactNode }) {
  const [w, t] = await Promise.all([signWords(page), getTranslations("pub")]);
  return (
    <div className="relative">
      <Sign
        type={page.type}
        category={page.category}
        seed={page.id}
        kind={w.kind}
        name={page.name}
        by={
          <>
            {first && (
              <>
                {t("by", { name: first })}
                {DOT}
              </>
            )}
            <span className="whitespace-nowrap">{w.place}</span>
          </>
        }
        size={size}
        className={className}
        testId={testId}
      />
      {children}
    </div>
  );
}
