import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { BackLink } from "@/components/aangan/BackLink";
import { TopBar } from "@/components/aangan/TopBar";
import { NameForm } from "@/app/signin/name/NameForm";
import { accountOrGuest } from "@/lib/auth/guard";

export const metadata = { title: "Your name" };

/** Profile → Edit name. The same form as sign-up; Save returns to Profile. */
export default async function EditNamePage() {
  const account = await accountOrGuest();
  if (!account) redirect("/signin?next=/profile/name");
  const [t, tn] = await Promise.all([getTranslations("profile"), getTranslations("name")]);
  const tc = await getTranslations("common");
  const [first = "", ...rest] = (account.fullName ?? "").trim().split(/\s+/);
  return (
    <>
      <TopBar title={t("nameTitle")} start={<BackLink href="/profile" label={tc("back")} />} />
      <main className="step-enter mx-auto max-w-lg px-4 pb-32">
        <h1 className="mt-2 font-display text-h1 text-ink">{tn("title")}</h1>
        <p className="mt-1 text-body text-ink-2">{tn("body")}</p>
        <NameForm first={first} last={rest.join(" ")} edit={{ cta: t("nameSave"), saved: t("nameSaved") }} />
      </main>
    </>
  );
}
