import { getTranslations } from "next-intl/server";
import { NotHere } from "@/components/aangan/NotHere";

/** A code that doesn't exist, or a page that's still a draft. Never says which. */
export default async function PageNotFound() {
  const t = await getTranslations("pub");
  return <NotHere body={t("notFoundBody")} />;
}
