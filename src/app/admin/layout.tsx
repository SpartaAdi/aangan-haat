import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { loadAdminGate } from "@/lib/admin/session";
import { adminT as t } from "@/lib/admin/t";
import { CodeForm, EmailForm, SetupForm } from "./GateForms";

export const metadata: Metadata = { title: "Admin", robots: { index: false, follow: false, nocache: true } };
// Never cached: the gate depends on this request's session.
export const dynamic = "force-dynamic";

/**
 * /admin (S3a). Desktop-first, English only, unlinked. Anyone who isn't an admin gets the normal
 * 404 page. An admin without a fresh authenticator code (aal2, < 12 h) sees only the code screens.
 */
export default async function AdminLayout({ children }: { children: ReactNode }) {
  const session = await loadAdminGate();
  if (session.gate === "hidden") notFound();

  const shell = (body: ReactNode, nav = false) => (
    <div lang="en" className="min-h-dvh bg-bg text-ink">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-6 py-3">
          <p className="font-display text-h2 text-ink">{t("title")}</p>
          {nav && (
            <nav aria-label={t("title")} className="flex flex-wrap gap-x-4 gap-y-1 text-body font-semibold">
              {(["home", "flats", "photos", "pages", "import", "drafts", "requests", "grievances", "audit"] as const).map((k) => (
                <Link key={k} href={k === "home" ? "/admin" : `/admin/${k}`} className="inline-flex min-h-11 items-center text-brand underline-offset-4 hover:underline">
                  {t(`nav.${k}`)}
                </Link>
              ))}
            </nav>
          )}
          <Link href="/" className="ms-auto text-small text-ink-3 underline-offset-4 hover:underline">
            {t("nav.back")}
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-6 py-8">{body}</main>
    </div>
  );

  if (session.gate === "enrol" && !session.hasEmail) {
    const keys = ["title", "body", "label", "send", "sending", "sent", "codeLabel", "confirm", "checking", "invalid", "taken", "wrong", "busy", "failed"] as const;
    // `sent` keeps its {email} slot; the form fills it in.
    const strings = Object.fromEntries(keys.map((k) => [k, k === "sent" ? t.raw("email.sent") as string : t(`email.${k}`)])) as Record<(typeof keys)[number], string>;
    return shell(<EmailForm strings={strings} />);
  }
  if (session.gate === "enrol") {
    return shell(
      <SetupForm
        strings={{
          title: t("setup.title"),
          body: t("setup.body"),
          start: t("setup.start"),
          starting: t("setup.starting"),
          scan: t("setup.scan"),
          manual: t("setup.manual"),
          enter: t("setup.enter"),
          label: t("code.label"),
          confirm: t("setup.confirm"),
          checking: t("code.checking"),
          failed: t("setup.failed"),
          wrong: t("code.wrong"),
          busy: t("code.busy"),
        }}
      />,
    );
  }
  if (session.gate === "code") {
    return shell(
      <CodeForm
        strings={{
          title: t("code.title"),
          body: t("code.body"),
          label: t("code.label"),
          submit: t("code.submit"),
          checking: t("code.checking"),
          wrong: t("code.wrong"),
          busy: t("code.busy"),
          failed: t("code.failed"),
        }}
      />,
    );
  }
  return shell(children, true);
}
