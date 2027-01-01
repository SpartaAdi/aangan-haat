import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { SignQuiet } from "@/components/aangan/sign/Sign";
import { TopBar } from "@/components/aangan/TopBar";
import { Button } from "@/components/ui/button";

/**
 * A page address that isn't there: old, mistyped, closed, or never was. Never says which.
 * F2: where a sign would hang, a quiet board says so; the way on is Home.
 */
export default async function NotFound() {
  const t = await getTranslations("problemScreen");
  return (
    <>
      <TopBar />
      <main className="step-enter mx-auto max-w-lg space-y-4 px-4 pt-2 pb-12" data-testid="not-here">
        <SignQuiet title={t("goneTitle")} />
        <p className="text-body text-ink-2">{t("goneBody")}</p>
        <Button asChild>
          <Link href="/" prefetch={false}>{t("toHome")}</Link>
        </Button>
      </main>
    </>
  );
}
