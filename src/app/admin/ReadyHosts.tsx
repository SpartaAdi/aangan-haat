import { adminST as t } from "@/lib/admin/t";
import { loadPageChecks } from "@/lib/admin/page-checks";
import { messageStrings } from "@/lib/admin/ui";
import { MessageButton } from "./MessageButton";

/**
 * R4a · Everything of a new page is through and its host doesn't know yet: the ready WhatsApp message, on top of each
 * screen where the last yes can be given (pages, photos, flats, FSSAI). Gone once the message was opened.
 */
export async function ReadyHosts() {
  const ready = (await loadPageChecks())?.filter((p) => p.state.ready && !p.told_at) ?? [];
  if (!ready.length) return null;
  return (
    <section className="space-y-4 rounded-card border-[1.5px] border-success bg-surface p-4" data-testid="ready-hosts">
      {ready.map((p) => (
        <div key={p.id} className="space-y-2">
          <h2 className="break-words text-body-strong text-ink">{t("ready.title", { page: p.name })}</h2>
          <p className="text-small text-ink-2">{t("ready.body", { host: p.host ?? t("ready.host") })}</p>
          <MessageButton target={{ kind: "page_ready", id: p.id }} label={t("ready.send", { host: p.host ?? t("ready.host") })} strings={messageStrings()} />
        </div>
      ))}
    </section>
  );
}
