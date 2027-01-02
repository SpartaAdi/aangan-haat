import { withWords } from "@/i18n/words";
import { loadAdminGate } from "@/lib/admin/session";
import { adminT as t } from "@/lib/admin/t";
import { ImportFlow } from "./ImportFlow";

const link = "inline-flex min-h-11 items-center rounded-card border-[1.5px] border-line bg-surface px-4 text-body font-semibold text-ink";

/** /admin/import (S3b): download the template, upload, preview every row, then create drafts in one go. */
async function ImportPage() {
  if ((await loadAdminGate()).gate !== "ok") return null;
  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="font-display text-h1 text-ink">{t("import.title")}</h1>
        <p className="text-body text-ink-2">{t("import.intro")}</p>
      </div>
      <section className="space-y-3 rounded-card bg-surface p-4 shadow-card">
        <h2 className="font-display text-h2 text-ink">{t("import.downloads")}</h2>
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-body font-semibold text-ink">{t("import.template")}:</span>
          <a className={link} href="/admin/import/template?format=xlsx" download>{t("import.xlsx")}</a>
          <a className={link} href="/admin/import/template?format=csv" download>{t("import.csv")}</a>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-body font-semibold text-ink">{t("import.sample")}:</span>
          <a className={link} href="/admin/import/template?format=xlsx&sample=1" download data-testid="sample-xlsx">{t("import.xlsx")}</a>
          <a className={link} href="/admin/import/template?format=csv&sample=1" download data-testid="sample-csv">{t("import.csv")}</a>
        </div>
        <p className="text-small text-ink-3">{t("import.rules")}</p>
      </section>
      <ImportFlow />
    </div>
  );
}

export default withWords("app/admin/import/page", ImportPage);
