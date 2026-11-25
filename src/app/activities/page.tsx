import { CalendarCheck } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { EmptyState } from "@/components/aangan/EmptyState";
import { ResidentNav } from "@/components/aangan/ResidentNav";
import { TopBar } from "@/components/aangan/TopBar";
import { accountOrGuest } from "@/lib/auth/guard";

export const metadata = { title: "My activities" };

export default async function ActivitiesPage() {
  await accountOrGuest();
  const t = await getTranslations("activities");
  return (
    <>
      <TopBar title={t("title")} />
      <main className="mx-auto max-w-lg px-4 pt-2 pb-32">
        <EmptyState icon={<CalendarCheck />} title={t("emptyTitle")} tips={[t("tip1"), t("tip2")]} cta={{ label: t("cta"), href: "/" }} />
      </main>
      <ResidentNav active="activities" />
    </>
  );
}
