import { SearchX } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { PlainScreen } from "./PlainScreen";
import { TopBar } from "./TopBar";

/**
 * An address that isn't there: old, mistyped, off, or someone else's. Never says which.
 * `host`: inside the host's own screens the way back is Today, not Home.
 */
export async function NotHere({ body, host = false }: { body?: string; host?: boolean }) {
  const t = await getTranslations("problemScreen");
  return (
    <>
      <TopBar />
      <PlainScreen icon={<SearchX />} title={t("goneTitle")} body={body ?? t("goneBody")} testId="not-here">
        <Button asChild>
          <Link href={host ? "/host/today" : "/"} prefetch={false}>{t(host ? "toToday" : "toHome")}</Link>
        </Button>
      </PlainScreen>
    </>
  );
}
