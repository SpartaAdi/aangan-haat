import { withWords } from "@/i18n/words";
import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { TopBar } from "@/components/aangan/TopBar";
import { signWords } from "@/components/aangan/sign/MySign";
import { accountOrGuest } from "@/lib/auth/guard";
import { loadMyPage } from "@/lib/host/load";
import { createSupabaseServer } from "@/lib/supabase/server";
import { BackToPage } from "../BackToPage";
import { NameForm } from "./NameForm";

export const metadata = { title: "Page name" };

/** F2 (A22) · My page › the pencil on the sign: change the page's name. She sees the sign repaint as she types. */
async function NamePage() {
  const account = await accountOrGuest();
  if (!account) redirect("/signin?as=host&next=/host/name");
  const supabase = await createSupabaseServer();
  const page = await loadMyPage(supabase);
  if (!page) redirect("/onboarding/host");
  const [t, tp, w] = await Promise.all([getTranslations("pageName"), getTranslations("pub"), signWords(page)]);
  const first = (account.fullName ?? "").trim().split(/\s+/)[0] ?? "";
  return (
    <>
      <TopBar main title={t("title")} start={<BackToPage />} />
      <main className="step-enter mx-auto max-w-lg space-y-4 px-4 pt-2 pb-12">
        <NameForm initial={page.name} type={page.type} category={page.category} seed={page.id} kind={w.kind} by={[first ? tp("by", { name: first }) : null, w.place].filter(Boolean).join(" · ")} />
        <p className="text-small text-ink-3">{t("keeps")}</p>
      </main>
    </>
  );
}

export default withWords("app/host/name/page", NamePage);
