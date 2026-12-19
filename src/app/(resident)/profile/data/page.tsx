import { Download, TriangleAlert } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { BackLink } from "@/components/aangan/BackLink";
import { TopBar } from "@/components/aangan/TopBar";
import { Button } from "@/components/ui/button";
import { accountOrGuest } from "@/lib/auth/guard";

export const metadata = { title: "Download my data" };

/**
 * S12a · Profile → Privacy & data → Download my data. A plain form POST (no browser code): the server builds the
 * Excel file and the phone saves it. Errors come back as ?e=limit|failed.
 */
export default async function MyDataPage({ searchParams }: { searchParams: Promise<{ e?: string }> }) {
  const account = await accountOrGuest();
  if (!account) redirect("/signin?next=/profile/data");
  const [t, tc, sp] = await Promise.all([getTranslations("myData"), getTranslations("common"), searchParams]);
  const err = sp.e === "limit" ? t("downloadTooMany") : sp.e === "failed" ? t("downloadFailed") : null;
  return (
    <>
      <TopBar title={t("downloadTitle")} start={<BackLink href="/profile" label={tc("back")} />} />
      <main className="mx-auto max-w-lg space-y-4 px-4 pt-2 pb-32">
        <h1 className="font-display text-h1 text-ink">{t("downloadTitle")}</h1>
        <p className="text-body text-ink-2">{t("downloadBody")}</p>
        <p className="flex items-start gap-2 text-body font-semibold text-warn-ink">
          <TriangleAlert className="mt-0.5 size-5 shrink-0" aria-hidden />
          {t("downloadWarn")}
        </p>
        {err && (
          <p role="alert" className="text-body font-semibold text-danger" data-testid="data-error">
            {err}
          </p>
        )}
        <form method="post" action="/profile/data/export" className="space-y-2">
          <Button type="submit" data-testid="data-download">
            <Download aria-hidden />
            {t("downloadButton")}
          </Button>
          <p className="text-small text-ink-3">{t("downloadLimit")}</p>
        </form>
      </main>
    </>
  );
}
