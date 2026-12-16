import { Bell } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Button } from "@/components/ui/button";
import { tellFollowers } from "../extras-actions";
import { card } from "../ui";

/**
 * S11a Part F · the follower count (a number only, never who; brief Part 3) and the explicit "Tell followers" tap.
 * Used on Your menu and on the festive menu screen.
 */
export async function TellFollowers({ page, from, count }: { page: string; from: "menu" | "drop"; count: number }) {
  const t = await getTranslations("food");
  return (
    <section className={`${card} space-y-2`} data-testid="followers">
      <p className="flex items-center gap-2 text-body-strong text-ink">
        <Bell className="size-5 shrink-0 text-ink-2" aria-hidden />
        <span data-testid="follower-count" data-n={count}>
          {t("followers", { n: count })}
        </span>
      </p>
      {count > 0 && (
        <form action={tellFollowers} className="space-y-1">
          <input type="hidden" name="page" value={page} />
          <input type="hidden" name="from" value={from} />
          <Button type="submit" variant="secondary" className="w-full" data-testid="tell-followers">
            {t("tellFollowers")}
          </Button>
          <p className="text-small text-ink-2">{t("tellNote")}</p>
        </form>
      )}
    </section>
  );
}
