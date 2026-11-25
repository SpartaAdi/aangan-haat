import { Bookmark } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { EmptyState } from "@/components/aangan/EmptyState";
import { ResidentNav } from "@/components/aangan/ResidentNav";
import { TopBar } from "@/components/aangan/TopBar";
import { accountOrGuest } from "@/lib/auth/guard";

export const metadata = { title: "Saved" };

export default async function SavedPage() {
  await accountOrGuest();
  const t = await getTranslations("saved");
  return (
    <>
      <TopBar title={t("title")} />
      <main className="mx-auto max-w-lg px-4 pt-2 pb-32">
        <EmptyState icon={<Bookmark />} title={t("emptyTitle")} tips={[t("tip1"), t("tip2")]} cta={{ label: t("cta"), href: "/" }} />
      </main>
      <ResidentNav active="saved" />
    </>
  );
}
