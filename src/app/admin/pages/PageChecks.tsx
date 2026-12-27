import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { adminDate, adminST as t, adminT } from "@/lib/admin/t";
import { loadPageChecks, type PageCheck } from "@/lib/admin/page-checks";
import { card, messageStrings } from "@/lib/admin/ui";
import { hostStateKeysFor } from "@/lib/host/state-keys";
import { labelsFrom } from "@/lib/host/timings";
import type { Category } from "@/lib/onboarding/catalog";
import { batchWhen } from "@/lib/roster/format";
import { rangeText } from "@/lib/rules/age-range";
import { rupees } from "@/lib/rules/money";
import { MessageButton } from "../MessageButton";
import { PageOk } from "./PageOk";

/** Where the other yeses are given. */
const WAITS = { photos: "/admin/photos", flat: "/admin/flats", fssai: "/admin/fssai" } as const;

/**
 * R4a · Pages a host has sent, oldest first: every word a neighbour will read, and one button, "Page is fine". A new page
 * can't go live without it (business_publish asks). A page whose yeses are all given waits below for its host.
 */
export async function PageChecks() {
  const all = await loadPageChecks();
  if (!all) return <p role="alert" className="text-body text-danger">{adminT("common.failed")}</p>;
  const open = all.filter((p) => !p.state.ready);
  const ready = all.filter((p) => p.state.ready);
  return (
    <section className="space-y-3" id="check" aria-labelledby="check-h" data-testid="page-checks">
      <h2 id="check-h" className="font-display text-h2 text-ink">{t("check.title")}</h2>
      <p className="text-small text-ink-3">{t("check.hint")}</p>
      {open.length === 0 && <p className={`${card} p-4 text-body text-ink-2`}>{t("check.empty")}</p>}
      <ul className="space-y-3">
        {open.map((p) => (
          <li key={p.id} className={`${card} space-y-3 p-4`} data-testid="page-check">
            <Words p={p} />
            <Open p={p} />
            {p.page_ok_at ? (
              <p className="text-small font-semibold text-success-ink">{t("check.done", { date: adminDate(p.page_ok_at) })}</p>
            ) : (
              <PageOk id={p.id} strings={{ ok: t("check.ok"), working: adminT("pages.working"), failed: adminT("pages.failed") }} />
            )}
          </li>
        ))}
      </ul>
      {ready.length > 0 && (
        <details className={`${card} p-4`} data-testid="page-ready-list">
          <summary className="inline-flex min-h-11 cursor-pointer items-center text-body font-semibold text-brand underline underline-offset-4">{t("check.waitsForHost", { n: ready.length })}</summary>
          <ul className="divide-y divide-line">
            {ready.map((p) => (
              <li key={p.id} className="space-y-2 py-3">
                <p className="break-words text-body text-ink">
                  <b className="font-semibold">{p.name}</b>
                  <span className="block text-small text-ink-3">{p.told_at ? t("check.told", { date: adminDate(p.told_at) }) : t("check.notTold")}</span>
                </p>
                <MessageButton target={{ kind: "page_ready", id: p.id }} label={t("ready.send", { host: p.host ?? t("ready.host") })} strings={messageStrings()} variant="secondary" />
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}

/** The page in words, as neighbours will read it. */
async function Words({ p }: { p: PageCheck }) {
  const [tc, tw, ts, tr, tf] = await Promise.all([getTranslations("hostCategories"), getTranslations("when"), getTranslations("states"), getTranslations("roster"), getTranslations("food")]);
  const days = labelsFrom((k, v) => tw(k as never, v as never));
  const camera = p.type === "class" || p.type === "event" ? "camera" : "cameraWork";
  const lines = [
    ...p.batches.map((b) => [b.name, batchWhen(b.days, b.start.slice(0, 5), b.end.slice(0, 5), days), b.age_band === "adults" ? t("check.adults") : t("check.ages", { band: rangeText(b.age_band as "adults", b.age_band_to as "adults" | null) }), `${rupees(b.fee * 100)} ${tr(`perCycle.${b.cycle as "monthly"}`)}`, t("check.places", { n: b.places })]),
    ...p.items.map((i) => [i.name, rupees(i.price * 100), i.unit, i.veg && tf(i.veg), i.allergens?.map((a) => (a === "none" ? tf("allergenNone") : tf(`allergen.${a as "milk"}`))).join(", "), i.note]),
  ];
  return (
    <div className="space-y-2">
      <div>
        <h3 className="break-words text-body-strong text-ink">{p.name}</h3>
        <p className="break-words text-small text-ink-2">{[p.category === "other" ? p.category_other : tc(p.category as Category), p.host, p.location === "clubhouse" ? t("check.clubhouse") : p.tower, t("check.sent", { date: adminDate(p.sent_at) })].filter(Boolean).join(" · ")}</p>
      </div>
      {p.bio && <p className="whitespace-pre-wrap break-words text-body text-ink">{p.bio}</p>}
      {p.when && <p className="break-words text-body text-ink-2">{p.when}</p>}
      {lines.length > 0 && (
        <ul className="list-disc space-y-0.5 pl-5 text-body text-ink">
          {lines.map((l, n) => (
            <li key={n} className="break-words">{l.filter(Boolean).join(" · ")}</li>
          ))}
        </ul>
      )}
      <p className="break-words text-small text-ink-2">
        {t("check.states")} {hostStateKeysFor(p.type).map((k) => `${ts(`items.${k === "camera" ? camera : k}`)}: ${p.answers?.[k] ? ts("yes") : ts("no")}`).join(" · ")}
      </p>
    </div>
  );
}

/** What else stands between this page and its host's "Go live". */
function Open({ p }: { p: PageCheck }) {
  const waits = p.state.checking.filter((k): k is keyof typeof WAITS => k in WAITS);
  return (
    <>
      {waits.length > 0 && (
        <p className="flex flex-wrap items-center gap-x-4 text-small text-ink-2" data-testid="check-waits">
          {t("check.also")}
          {waits.map((k) => (
            <Link key={k} href={WAITS[k]} className="inline-flex min-h-11 items-center font-semibold text-brand underline underline-offset-4">
              {t(`check.waits.${k}`)}
            </Link>
          ))}
        </p>
      )}
      {p.state.left.length > 0 && <p className="text-small text-warn-ink">{t("check.hostLeft", { what: p.state.left.map((k) => t(`check.left.${k as "photos"}`)).join(", ") })}</p>}
    </>
  );
}
