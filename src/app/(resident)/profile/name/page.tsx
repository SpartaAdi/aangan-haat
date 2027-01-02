import { withWords } from "@/i18n/words";
import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { BackToAccount } from "@/components/aangan/BackToAccount";
import { TopBar } from "@/components/aangan/TopBar";
import { NameForm } from "@/app/signin/name/NameForm";
import { accountOrGuest } from "@/lib/auth/guard";

export const metadata = { title: "Your name" };

/** Profile → Edit profile: the name (same form as sign-up; Save returns to Profile) + how you sign in. */
async function EditNamePage() {
  const account = await accountOrGuest();
  if (!account) redirect("/signin?next=/profile/name");
  const [t, tn] = await Promise.all([getTranslations("profile"), getTranslations("name")]);
  const tc = await getTranslations("common");
  const phone = account.phone ? `+91 ${account.phone.replace(/\D/g, "").slice(-10)}` : null;
  const [first = "", ...rest] = (account.fullName ?? "").trim().split(/\s+/);
  return (
    <>
      <TopBar title={t("nameTitle")} start={<BackToAccount label={tc("back")} />} />
      <main className="step-enter mx-auto max-w-lg px-4 pb-32">
        <h1 className="mt-2 font-display text-h1 text-ink">{tn("title")}</h1>
        <p className="mt-1 text-body text-ink-2">{tn("body")}</p>
        <NameForm first={first} last={rest.join(" ")} edit={{ cta: t("nameSave"), saved: t("nameSaved") }} />
        {/* S9c V-5: phone and email moved here from the top of Profile. Read-only: they are how this person signs in. */}
        {(phone || account.session.email) && (
          <section className="mt-6 rounded-card bg-surface p-4 shadow-card" data-testid="sign-in-details">
            <h2 className="text-small font-semibold text-ink-2">{t("detailsTitle")}</h2>
            {phone && <p className="mt-1 text-body text-ink">{t("detailsPhone", { phone })}</p>}
            {account.session.email && <p className="mt-1 break-all text-body text-ink">{t("detailsEmail", { email: account.session.email })}</p>}
          </section>
        )}
      </main>
    </>
  );
}

export default withWords("app/(resident)/profile/name/page", EditNamePage);
