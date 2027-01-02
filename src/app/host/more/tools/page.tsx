import { withWords } from "@/i18n/words";
import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { BackLink } from "@/components/aangan/BackLink";
import { TopBar } from "@/components/aangan/TopBar";
import { accountOrGuest } from "@/lib/auth/guard";
import { loadFeatures } from "@/lib/host/features";
import { loadMyPagesOnce } from "@/lib/host/load";
import { loadFirstBatches, toolDoors } from "@/lib/host/tool-doors";
import { toolsFor } from "@/lib/host/tools";
import { ToolsList } from "./ToolsList";

export const metadata = { title: "Extra tools" };
export const dynamic = "force-dynamic";

/**
 * R4b · More › Extra tools (PLAN.md §12): one line and one switch per tool, only the ones that fit her pages. "Turn on"
 * opens the tool's first step; a tool that is On says where it lives and opens there. A tool whose admin switch is Off
 * isn't in the list, and not in the page's data either. Without a page there is nothing to turn on: back to More.
 */
async function ExtraToolsPage() {
  const account = await accountOrGuest();
  if (!account) redirect("/signin?as=host&next=/host/more/tools");
  const [pages, features, th, t, tc] = await Promise.all([loadMyPagesOnce(), loadFeatures(), getTranslations("hostMore"), getTranslations("extraTools"), getTranslations("common")]);
  const tools = toolsFor(pages.map((p) => p.type), features.tools);
  if (!tools.length) redirect("/host/more");
  const batches = await loadFirstBatches(pages);
  const rows = tools.map((tool) => ({ tool, on: features.on[tool], fresh: !!features.tools[tool]?.fresh, ...toolDoors(tool, pages, batches) }));
  return (
    <>
      <TopBar main title={th("toolsTitle")} start={<BackLink href="/host/more" label={tc("back")} />} />
      <main className="step-enter mx-auto max-w-lg space-y-3 px-4 pt-2 pb-12">
        <p className="text-body text-ink-2">{t("intro")}</p>
        <ToolsList rows={rows} />
      </main>
    </>
  );
}

export default withWords("app/host/more/tools/page", ExtraToolsPage);
