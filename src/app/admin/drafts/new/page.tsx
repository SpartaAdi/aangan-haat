import { withWords } from "@/i18n/words";
import Link from "next/link";
import { categoryLabels } from "@/lib/admin/categories";
import { loadAdminGate } from "@/lib/admin/session";
import { adminT as t } from "@/lib/admin/t";
import { todayIST } from "@/lib/concierge/parse";
import { DraftForm } from "../DraftForm";

/** /admin/drafts/new (S3b): a draft page for a host who asked. Private until she claims it. */
async function NewDraftPage() {
  if ((await loadAdminGate()).gate !== "ok") return null;
  return (
    <section className="max-w-4xl space-y-4">
      <Link href="/admin/drafts" className="inline-flex min-h-11 items-center text-body font-semibold text-brand underline-offset-4 hover:underline">
        {t("drafts.back")}
      </Link>
      <h1 className="font-display text-h1 text-ink">{t("drafts.newTitle")}</h1>
      <p className="text-small text-ink-3">{t("drafts.intro")}</p>
      <DraftForm
        id={null}
        phoneLast4={null}
        categoryLabels={categoryLabels()}
        initial={{ business_name: "", type: "", category: "", category_other: "", tower: "", contact_phone: "", contact_name: "", timings_note: "", claim_language: "en", seen_on: todayIST(), admin_note: "" }}
      />
    </section>
  );
}

export default withWords("app/admin/drafts/new/page", NewDraftPage);
