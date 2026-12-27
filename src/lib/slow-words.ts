import { useTranslations } from "next-intl";

export type SlowWords = { slow: string; retry: string };

/**
 * The two words of slowGuard, from `common` (EN + HI). In a file of their own, so a part drawn on the server can read
 * them: slow.ts knows the toast, and through it the server would put the toast library into the page's first load.
 */
export function useSlowWords(): SlowWords {
  const t = useTranslations("common");
  return { slow: t("slow"), retry: t("tryAgain") };
}
