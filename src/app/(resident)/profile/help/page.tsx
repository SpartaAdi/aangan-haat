import { getLocale, getTranslations } from "next-intl/server";
import { ChevronRight, FileText } from "lucide-react";
import Link from "next/link";
import { HelpButton } from "@/components/aangan/HelpButton";
import { SupportEmail } from "@/components/aangan/SupportEmail";
import { BackLink } from "@/components/aangan/BackLink";
import { TopBar } from "@/components/aangan/TopBar";
import { Button } from "@/components/ui/button";
import { accountOrGuest } from "@/lib/auth/guard";
import { createSupabaseServer } from "@/lib/supabase/server";
import { AskForm, ComplaintForm } from "./HelpForms";

export const metadata = { title: "Help" };

type Req = { id: string; kind: "make_page" | "fix_details" | "other" | "claim_confirm"; status: "open" | "done" | "approved" | "refused"; created_at: string };
type Complaint = { id: string; ref: number; status: "open" | "acknowledged" | "resolved"; body: string; created_at: string; ack_due_at: string; reply_note: string | null };

const card = "rounded-card bg-surface p-4 shadow-card";
/** Reference number as the person was shown it, e.g. G-0007. */
const refText = (n: number) => `G-${String(n).padStart(4, "0")}`;

/** Profile → Help (S3b): WhatsApp Aditya · Ask Aangan for help (hosts) · Raise a complaint · status of each. */
export default async function HelpPage() {
  const account = await accountOrGuest();
  const [t, locale] = await Promise.all([getTranslations("support"), getLocale()]);
  const tc = await getTranslations("common");
  const tl = await getTranslations("legalDoc");
  const when = (iso: string) =>
    new Intl.DateTimeFormat(locale === "hi" ? "hi-IN" : "en-IN", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" }).format(new Date(iso));

  let requests: Req[] = [];
  let complaints: Complaint[] = [];
  if (account) {
    const supabase = await createSupabaseServer();
    const [r, c] = await Promise.all([
      supabase.from("help_request").select("id, kind, status, created_at").order("created_at", { ascending: false }).limit(10),
      supabase.from("grievance").select("id, ref, status, body, created_at, ack_due_at, reply_note").order("created_at", { ascending: false }).limit(10),
    ]);
    requests = (r.data ?? []) as Req[];
    complaints = (c.data ?? []) as Complaint[];
  }
  const isHost = !!account?.profile.roles.includes("host");

  return (
    <>
      <TopBar title={t("title")} start={<BackLink href="/profile" label={tc("back")} />} />
      <main className="mx-auto max-w-lg space-y-4 px-4 pt-2 pb-32">
        <h1 className="font-display text-h1 text-ink">{t("title")}</h1>
        <p className="text-body text-ink-2">{t("intro")}</p>
        <HelpButton className="w-full" />

        {isHost && (
          <section id="ask" className={`${card} scroll-mt-20 space-y-3`}>
            <div>
              <h2 className="font-display text-h2 text-ink">{t("askTitle")}</h2>
              <p className="text-small text-ink-2">{t("askBody")}</p>
            </div>
            <AskForm />
            {requests.length > 0 && (
              <div className="border-t border-line pt-3">
                <h3 className="text-micro font-semibold uppercase tracking-micro text-ink-3">{t("yourRequests")}</h3>
                <ul className="mt-2 space-y-2" data-testid="my-requests">
                  {requests.map((r) => (
                    <li key={r.id} className="flex flex-wrap justify-between gap-x-3 text-body">
                      <span className="min-w-0 break-words text-ink">{t(`kind.${r.kind}`)}</span>
                      <span className={r.status === "open" ? "text-ink-2" : r.status === "refused" ? "text-danger" : "text-success-ink"}>{t(`requestStatus.${r.status}`)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        )}

        <section id="complaint" className={`${card} scroll-mt-20 space-y-3`}>
          <div>
            <h2 className="font-display text-h2 text-ink">{t("complaintTitle")}</h2>
            <p className="text-small text-ink-2">{t("complaintBody")}</p>
          </div>
          {account ? (
            <ComplaintForm />
          ) : (
            <div className="space-y-3">
              <p className="text-body text-ink-2">{t("signInTitle")}</p>
              <Button asChild>
                <Link href="/signin?next=/profile/help">{t("signIn")}</Link>
              </Button>
            </div>
          )}
          {complaints.length > 0 && (
            <div className="border-t border-line pt-3">
              <h3 className="text-micro font-semibold uppercase tracking-micro text-ink-3">{t("yourComplaints")}</h3>
              <ul className="mt-2 space-y-3" data-testid="my-complaints">
                {complaints.map((c) => (
                  <li key={c.id} className="space-y-1">
                    <p className="flex flex-wrap justify-between gap-x-3 text-body">
                      <span className="font-semibold text-ink">{refText(c.ref)}</span>
                      <span className={c.status === "resolved" ? "text-success-ink" : "text-ink-2"}>{t(`status.${c.status}`)}</span>
                    </p>
                    <p className="line-clamp-2 break-words text-small text-ink-2">{c.body}</p>
                    {c.status === "open" && <p className="text-small text-ink-3">{t("dueBy", { time: when(c.ack_due_at) })}</p>}
                    {c.reply_note && (
                      <p className="rounded-chip bg-brand-tint px-3 py-2 text-small text-ink">
                        <span className="block font-semibold">{t("reply")}</span>
                        <span className="whitespace-pre-wrap break-words">{c.reply_note}</span>
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
        {/* S9c P-4: Terms and privacy live one tap down from Help (Profile has one "Help, complaints & terms" row). */}
        <Link href="/profile/legal" prefetch={false} className={`${card} pressable flex min-h-14 items-center gap-3 py-3`} data-testid="legal-row">
          <FileText className="size-5 shrink-0 text-brand" aria-hidden />
          <span className="min-w-0 flex-1 break-words text-body font-semibold text-ink">{t("legalRow")}</span>
          <ChevronRight className="size-5 shrink-0 text-ink-3" aria-hidden />
        </Link>
        <SupportEmail />
        {/* S7c: one quiet line to the Complaints & contact page (timelines, every way to reach us). */}
        <p className="text-center text-small text-ink-2" data-testid="help-legal-line">
          {tl.rich("helpLine", {
            link: (chunks) => (
              <a href="/contact?from=help" className="inline-block py-3 font-semibold text-brand underline underline-offset-4">
                {chunks}
              </a>
            ),
          })}
        </p>
      </main>
    </>
  );
}
