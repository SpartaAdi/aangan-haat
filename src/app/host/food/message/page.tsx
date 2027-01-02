import { withWords } from "@/i18n/words";
import { MessageCircle } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { EmptyState } from "@/components/aangan/EmptyState";
import { TopBar } from "@/components/aangan/TopBar";
import { MessageSwitch } from "@/components/aangan/WorkSwitch";
import { loadMenu } from "@/lib/food/load";
import { chosenFoodPage } from "@/lib/food/page";
import { rupees } from "@/lib/food/rules";
import { pageUrl } from "@/lib/host/rules";
import { appOrigin } from "@/lib/site";
import { CopyShare } from "../CopyShare";
import { Back } from "../ui";

export const metadata = { title: "Message" };
export const dynamic = "force-dynamic";

/** S11a · Message tile for a food page: today's menu (items that are on, with "left" when she set a most-per-day). */
async function FoodMessagePage() {
  const { supabase, page } = await chosenFoodPage("/host/food/message");
  const [t, menu, origin] = await Promise.all([getTranslations("food"), loadMenu(supabase, page.id), appOrigin()]);
  const on = menu.filter((m) => m.on && m.left !== 0);
  const items = on.map((m) => `• ${m.name} — ${rupees(m.price)}${m.unit ? ` (${m.unit})` : ""}${m.left !== null ? ` · ${t("left", { n: m.left })}` : ""}`).join("\n");
  const text = t("msgText", { page: page.name, items, url: pageUrl(origin, page.page_code, page.name) });
  return (
    <>
      <TopBar main title={t("msgTitle")} start={<Back href="/host/today" />} />
      <main className="step-enter mx-auto max-w-lg space-y-4 px-4 pt-2 pb-12">
        <MessageSwitch at={page.id} />
        <p className="text-body text-ink-2">{t("msgIntro")}</p>
        {on.length === 0 ? (
          <EmptyState className="empty-cat-food" icon={<MessageCircle />} title={t("msgNone")} cta={{ label: t("menuTitle"), href: "/host/food/menu" }} />
        ) : (
          <>
            <pre className={`msg-bubble px-3.5 py-3 whitespace-pre-wrap break-words font-sans text-body`} data-testid="food-msg-text">
              {text}
            </pre>
            <CopyShare text={text} testId="food-msg" />
          </>
        )}
      </main>
    </>
  );
}

export default withWords("app/host/food/message/page", FoodMessagePage);
