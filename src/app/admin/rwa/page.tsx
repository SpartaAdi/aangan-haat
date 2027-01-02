import { withWords } from "@/i18n/words";
import type { Metadata } from "next";
import { loadRwaMonth } from "@/lib/admin/rwa";
import { loadAdminGate } from "@/lib/admin/session";
import { adminST as ts, adminT as t } from "@/lib/admin/t";
import { createSupabaseServer } from "@/lib/supabase/server";
import { PrintButton } from "./PrintButton";
import { RwaSheet } from "./RwaSheet";

/** The browser suggests this as the PDF's file name. For an admin only: a fixed title also travels with everyone else's 404 page. */
export async function generateMetadata(): Promise<Metadata> {
  return (await loadAdminGate()).gate === "ok" ? { title: { absolute: ts("rwa.fileTitle") } } : {};
}

/**
 * /admin/rwa (S13g2 run 2): last month's totals for the RWA on one A4 page. Only last month, because we don't keep which
 * pages were live on an older date. Aangan stores and sends nothing; Aditya decides whether to hand it over (Host
 * Agreement §3: hosts are told, "you will be asked first" stays for anything about a host).
 */
async function AdminRwaPage() {
  if ((await loadAdminGate()).gate !== "ok") return null;
  const report = await loadRwaMonth(await createSupabaseServer());
  if (!report) return <p role="alert" className="text-body font-semibold text-danger">{t("common.failed")}</p>;
  return (
    <div className="max-w-2xl space-y-4 print:max-w-none">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <p className="text-body text-ink-2">{ts("rwa.hint")}</p>
        <PrintButton label={ts("rwa.print")} />
      </div>
      <RwaSheet report={report} />
    </div>
  );
}

export default withWords("app/admin/rwa/page", AdminRwaPage);
