import { withWords } from "@/i18n/words";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { loadAdminGate } from "@/lib/admin/session";
import { blockOldWording } from "@/lib/auth/guard";
import { adminST as ts, adminT as t } from "@/lib/admin/t";
import { AdminNav } from "./AdminNav";
import { CodeForm, EmailForm, SetupForm } from "./GateForms";

/** S-IA build (Q3): the links in 4 labelled groups (plan B.2 ADMIN). S13g2 adds the FSSAI guide and the RWA page. */
const ADMIN_NAV = [
  { key: "inbox", links: ["home", "flats", "fssai", "photos", "reports", "grievances", "requests"] },
  { key: "pages", links: ["pages", "hosts"] },
  { key: "content", links: ["drafts", "import", "ideas", "tips", "guide"] },
  { key: "logs", links: ["demand", "rwa", "audit"] },
] as const;

export const metadata: Metadata = { title: "Admin", robots: { index: false, follow: false, nocache: true } };
// Never cached: the gate depends on this request's session.
export const dynamic = "force-dynamic";

/**
 * /admin (S3a). Desktop-first, English only, unlinked. Anyone who isn't an admin gets the normal
 * 404 page. An admin without a fresh authenticator code (aal2, < 12 h) sees only the code screens.
 */
async function AdminLayout({ children }: { children: ReactNode }) {
  const session = await loadAdminGate();
  if (session.gate === "hidden") notFound();
  // S12b: an admin who agreed only to an older wording re-accepts first, like everyone else.
  await blockOldWording();

  const shell = (body: ReactNode, nav = false) => (
    <div lang="en" className="min-h-dvh bg-bg text-ink print:min-h-0 print:bg-white">
      <header className="border-b border-line bg-surface print:hidden">
        <div className="mx-auto max-w-6xl space-y-1 px-4 py-2 sm:px-6">
          <div className="flex items-center justify-between gap-3">
            <p className="font-display text-h2 text-ink">{t("title")}</p>
            <Link href="/" className="inline-flex min-h-11 items-center text-small text-ink-3 underline-offset-4 hover:underline">
              {t("nav.back")}
            </Link>
          </div>
          {nav && (
            <AdminNav
              label={t("title")}
              groups={ADMIN_NAV.map((g) => ({
                label: t(`navGroup.${g.key}`),
                links: g.links.map((k) => ({ href: k === "home" ? "/admin" : `/admin/${k}`, text: k === "rwa" ? ts("nav.rwa") : t(`nav.${k}`) })),
              }))}
            />
          )}
        </div>
      </header>
      {/* break-words is inherited: a name of one long word wraps in every admin list, never wider than the phone (main #410). */}
      <main className="mx-auto break-words max-w-6xl px-4 py-6 sm:px-6 sm:py-8 print:p-0">{body}</main>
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
          hint: t("code.hint"),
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
          hint: t("code.hint"),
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

export default withWords("app/admin/layout", AdminLayout);
