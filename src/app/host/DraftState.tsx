import { ClipboardCheck, Clock, Eye, FileCheck2, FileText, Home, Images, ListPlus, ShieldCheck, Smartphone } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import type { ReactNode } from "react";
import { ListRow } from "@/components/aangan/ListRow";
import type { MyPage } from "@/lib/host/load";
import { PHOTO_MIN } from "@/lib/host/rules";
import type { SetupState } from "@/lib/onboarding/save";
import { SETUP_PATH } from "@/lib/onboarding/setup-path";
import { Lead, LeadButton, LeadNote, LeadTitle } from "./today/Lead";

const ICON: Record<string, ReactNode> = {
  first: <ListPlus aria-hidden />,
  photos: <Images aria-hidden />,
  states: <ShieldCheck aria-hidden />,
  mobile: <Smartphone aria-hidden />,
  flat: <Home aria-hidden />,
  fssai: <FileText aria-hidden />,
  declaration: <FileCheck2 aria-hidden />,
  bio: <FileText aria-hidden />,
  when: <Clock aria-hidden />,
  agreement: <FileCheck2 aria-hidden />,
  send: <ClipboardCheck aria-hidden />,
};
/** The last screen of set-up holds these four together. */
const LAST = ["bio", "when", "agreement", "send"];
const SCREEN: Record<string, string> = { first: "first", photos: "photos", states: "states", flat: "flat", fssai: "food", declaration: "food" };

/** Where one missing thing is fixed: in set-up while the page was never sent, on its own screen afterwards. */
function door(k: string, type: MyPage["type"], inSetup: boolean): string {
  if (k === "mobile") return "/host/mobile";
  if (inSetup) return SCREEN[k] ? `${SETUP_PATH}?s=${SCREEN[k]}` : `${SETUP_PATH}?s=send`;
  if (k === "first") return type === "food" ? "/host/food/menu" : type === "class" ? "/host/students" : "/host/catalog";
  if (k === "agreement") return "/host/agreement?next=/host";
  return { photos: "/host/photos", states: "/host/states", flat: "/profile/flat", fssai: "/host/food/fssai", declaration: "/host/food/declaration", bio: "/host/bio", when: "/host/when" }[k] ?? "/host";
}

/**
 * R4a · My page while neighbours can't see it: one sentence and one button; what is left for her, each line opening the
 * screen that fixes it; and apart from that what waits for Aditya. Photos and papers she sent are never "left".
 */
export async function DraftState({ page, state, block, reasons }: { page: MyPage; state: SetupState; block: "stopped" | "leaving" | null; reasons: Partial<Record<string, string | null>> }) {
  const [t, ts, tp, tpage] = await Promise.all([getTranslations("draft"), getTranslations("setup"), getTranslations("publish"), getTranslations("page")]);
  const inSetup = !state.sent_at && !state.was_live;
  const kind = page.type === "event" ? "class" : page.type;
  const word = (k: string) => (k === "first" ? ts(`left.first.${kind}`) : k === "photos" ? ts("left.photos", { n: Math.max(1, PHOTO_MIN - state.photos) }) : ts(`left.${k as "bio"}`));
  const own = inSetup ? state.left.filter((k) => !LAST.includes(k)) : state.left;
  const last = inSetup ? state.left.filter((k) => LAST.includes(k) && k !== "send") : [];
  const rows = [
    ...own.map((k) => ({ k, label: word(k), note: reasons[k] ?? null })),
    ...(inSetup ? [{ k: "send", label: ts("left.send"), note: last.map(word).join(" · ") || null }] : []),
  ];
  const first = rows[0];
  // Once sent, the headline counts what is missing; before that "Carry on" says enough.
  const title = inSetup ? t("title") : rows.length ? t("fix", { n: rows.length }) : state.was_live ? t("offTitle") : ts("sent.title");
  const note = inSetup ? t("body") : state.was_live ? t("body") : rows.length ? t("body") : t("sentNote");
  return (
    <>
      <Lead over={page.name} title={<LeadTitle small={title.length > 28}>{title}</LeadTitle>} data-testid="draft-state" data-state={inSetup ? "draft" : state.was_live ? "off" : rows.length ? "fix" : "sent"}>
        <LeadNote>{note}</LeadNote>
        {inSetup || first ? (
          <div className="pt-1.5">
            <LeadButton href={inSetup ? SETUP_PATH : door(first!.k, page.type, false)} data-testid="carry-on">
              {t("carryOn")}
            </LeadButton>
          </div>
        ) : (
          state.was_live &&
          !block && (
            <div className="pt-1.5">
              <LeadButton href="/host/publish" data-testid="publish-again">
                {tp("go")}
              </LeadButton>
            </div>
          )
        )}
      </Lead>
      {block && (
        <section className="rounded-card bg-wait px-4 py-3" data-testid="publish-blocked">
          <p className="break-words text-body text-ink">{tp(block)}</p>
          <Link href={block === "leaving" ? "/profile/delete" : "/profile/help#ask"} prefetch={false} className="pressable inline-flex min-h-11 items-center text-body font-semibold text-brand underline underline-offset-4">
            {block === "leaving" ? tp("leavingLink") : tpage("askAbout")}
          </Link>
        </section>
      )}
      {rows.length > 0 && (
        <section data-testid="whats-left">
          <h2 className="font-display text-h2 text-ink">{t("left")}</h2>
          <ul className="lines">
            {rows.map((r) => (
              <ListRow key={r.k} href={door(r.k, page.type, inSetup)} icon={ICON[r.k]} title={r.label} note={r.note} whole data-testid={`left-${r.k}`} />
            ))}
          </ul>
        </section>
      )}
      {state.checking.length > 0 && (
        <section data-testid="being-checked">
          <h2 className="font-display text-h2 text-ink">{t("checking")}</h2>
          <p className="text-small text-ink-2">{t("checkingNote")}</p>
          <ul className="lines">
            {state.checking.map((k) => (
              <li key={k} className="flex min-h-12 items-center gap-3 py-2 text-body text-ink" data-testid={`checking-${k}`}>
                <Eye className="size-5.5 shrink-0 text-ink-3" aria-hidden />
                {t(`check.${k as "page"}`)}
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
