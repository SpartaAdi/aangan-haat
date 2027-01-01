"use client";

import { ArrowLeft } from "lucide-react";
import { useTranslations } from "next-intl";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type MouseEvent, type ReactNode } from "react";
import { showNeed } from "@/components/aangan/onboarding/show-need";
import { SetupSteps } from "@/components/aangan/onboarding/SetupSteps";
import type { contentProblem } from "@/lib/host/content";
import { asksAudience, type BusinessType } from "@/lib/onboarding/catalog";
import { isDraftComplete, loadHostDraft, newHostDraft, openAt, parseHostDraft, readyToSave, saveHostDraft, type HostDraft } from "@/lib/onboarding/draft";
import { HOST_KEY, clearKey } from "@/lib/onboarding/store";
import { audienceOf, emptyFirst, firstNeeds, signInRoad, stateMissing, stepOf, type Road, type Screen } from "@/lib/onboarding/setup";
import { useStored } from "@/lib/onboarding/useStored";
import { saveSetup } from "../setup/actions";
import { basicsNeed } from "./steps/basics-need";
import { Kind } from "./steps/Kind";
// F2: the sign's styles load with this screen, not with the steps that come later. A stylesheet inside a part that
// loads on tap would add a stylesheet loader (0.5 KB) to the script every page of the app carries.
import "@/components/aangan/sign/sign.css";

// The code of screens 2 to 5 comes in one file while screen 1 is read: nobody waits for it, and the first screen stays light.
const loadRest = () => import("./steps/rest");
const blank = () => <div className="min-h-[60dvh]" aria-busy />;
const Basics = dynamic(() => loadRest().then((m) => m.Basics), { loading: blank });
const First = dynamic(() => loadRest().then((m) => m.First), { loading: blank });
const PhonePhotos = dynamic(() => loadRest().then((m) => m.PhonePhotos), { loading: blank });
const States = dynamic(() => loadRest().then((m) => m.States), { loading: blank });
const SetupFoot = dynamic(() => loadRest().then((m) => m.SetupFoot));
const SoFar = dynamic(() => loadRest().then((m) => m.SoFar), { loading: () => <div className="h-[9.75rem]" aria-hidden /> });

const SCREEN: Record<number, Screen> = { 1: "kind", 2: "basics", 3: "first", 4: "photos", 5: "states" };
const at = (s: number) => `/onboarding/host?s=${s}`;
/** The screen the address names. (Not useSearchParams: that one word would make every page of the app heavier.) */
const named = () => Number(new URLSearchParams(window.location.search).get("s")) || 0;
const heard = new Set<() => void>();
const hear = (f: () => void) => {
  heard.add(f);
  window.addEventListener("popstate", f);
  return () => {
    heard.delete(f);
    window.removeEventListener("popstate", f);
  };
};
const put = (how: "pushState" | "replaceState", s: number) => {
  window.history[how](null, "", at(s));
  heard.forEach((f) => f());
};
const KINDS = /^(class|food|service|made|event)$/;

/** S9 Part B "Host this" from an idea or kit: what the new draft starts with. */
export type HostPrefill = { type: BusinessType; category: string; categoryOther: string; name: string };

/**
 * R4a · Becoming a host, screens 1 to 5. They need no account and, once open, no connection: every answer stands on the
 * phone as it is given, and going on or back only changes the address, not the page.
 */
export function HostJourney({ road, start, events, fresh, prefill, homeTower, accountTower, first, children }: {
  road: Road;
  /** The screen the address names, as the server read it. */
  start: number;
  /** The Events switch: only then a new page can be an event. */
  events: boolean;
  /** "Add another page": a new draft, never the page that is saved already. */
  fresh: boolean;
  prefill?: HostPrefill;
  /** S10c: the tower of a signed-in host's confirmed flat. Then "at home" means that tower, and there is no picker. */
  homeTower?: string;
  /** R3a: the tower in a signed-in person's account, confirmed or not: where the draft starts. */
  accountTower: string | null;
  /** A signed-in host's first name: the suggested page name starts with it ("Meera's Dance class"). */
  first?: string;
  /** The right side of the bar (Skip, language), drawn by the server. */
  children: ReactNode;
}) {
  const t = useTranslations("setup");
  const tc = useTranslations("common");
  const th = useTranslations("host");
  const tp = useTranslations("photos");
  const ts = useTranslations("states");
  const tContent = useTranslations("content");
  const router = useRouter();
  const asked = useSyncExternalStore(hear, named, () => start);
  const d = useStored(HOST_KEY, parseHostDraft);
  const [tried, setTried] = useState(0);
  const [photos, setPhotos] = useState(0);
  const [saving, setSaving] = useState<"no" | "now" | "failed">("no");
  const main = useRef<HTMLElement>(null);

  // How far the answers reach. An address beyond that opens the first screen that still needs something.
  const reach = !d?.type ? 1 : !isDraftComplete(d) ? 2 : d.type !== "event" && firstNeeds(d.type, d.first) ? 3 : 5;
  const wanted = asked >= 1 && asked <= 5 ? asked : d === undefined || asked ? Math.min(5, asked) || 1 : openAt(d);
  const step = d === undefined ? (asked > 1 ? 0 : 1) : Math.min(reach, wanted === 3 && d?.type === "event" ? 4 : wanted);

  // Once per arrival, and read from the address itself: Back to an address that was used up must not start again.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const isNew = q.get("new") === "1";
    const kind = q.get("kind");
    const was = loadHostDraft();
    let next = was ?? newHostDraft(accountTower);
    if (isNew) {
      if (was) void loadRest().then((m) => m.dropPhotos(was.id));
      next = newHostDraft(accountTower);
      if (prefill) next = { ...next, ...prefill, nameIsSuggested: false };
    }
    if (kind && KINDS.test(kind) && next.type !== kind) next = withKind(next, kind as BusinessType);
    if (homeTower && next.location === "tower") next = { ...next, tower: homeTower };
    if (next !== was) saveHostDraft(next);
    if (isNew || kind) put("replaceState", kind ? 2 : prefill ? openAt(next) : 1);
  }, [accountTower, homeTower, prefill, asked]);

  // The address says which screen is open, also when it asked for one that can't be open yet.
  useEffect(() => {
    if (d === undefined || !step || window.location.search.includes("new=1") || window.location.search.includes("kind=")) return;
    if (asked !== step && !(asked === 0 && step === 1)) put("replaceState", step);
  }, [asked, step, d]);

  // The next screen's code, while this one is read, and the word lists for the text boxes with it.
  const [check, setCheck] = useState<typeof contentProblem | null>(null);
  useEffect(() => {
    loadRest().then((m) => setCheck(() => m.contentProblem), () => undefined);
  }, [step]);

  const go = useCallback((s: number) => {
    // The first address has no screen in it. Named before it is left, or the phone's Back would open the last screen again.
    if (!named()) put("replaceState", 1);
    put("pushState", s);
    window.scrollTo(0, 0);
    setTried(0);
    setSaving("no");
    // A screen reader starts at the new screen's top, like after a page load.
    requestAnimationFrame(() => main.current?.focus({ preventScroll: true }));
  }, []);
  const count = useCallback((n: number) => setPhotos(n), []);

  const event = d?.type === "event";
  const backTo = step <= 1 ? "/" : at(step === 4 && event ? 2 : step - 1);
  const back = (e: MouseEvent) => {
    if (step <= 1) return;
    e.preventDefault();
    go(step === 4 && event ? 2 : step - 1);
  };

  const refuse = (text: string) => {
    const bad = d?.type ? check?.(d.type, text) : null;
    return bad ? tContent(bad.kind, { word: bad.word }) : null;
  };
  const update = (patch: Partial<HostDraft>) => d && saveHostDraft({ ...d, ...patch });

  let need: string | null = null;
  let words: string | null = null;
  if (d?.type && step === 2) need = basicsNeed(d) ?? (d.category === "other" && refuse(d.categoryOther) ? "other" : refuse(d.name) ? "name" : null);
  if (d?.type && step === 3) need = firstNeeds(d.type, d.first) ?? (d.type !== "class" && refuse(d.first.item) ? "item" : null);
  if (d?.type && step === 4 && photos < 2) {
    need = "photos";
    words = t("need.photos", { n: 2 - photos });
  }
  const line = d?.type && step === 5 ? stateMissing(d.type, d.answers) : null;
  if (line) need = `state-${line}`;

  const leave = async () => {
    if (!d || !readyToSave(d)) return go(reach);
    if (road.guest) return router.push(`/signin?as=host&next=${encodeURIComponent(signInRoad(d.type))}`);
    setSaving("now");
    const r = await saveSetup(d).catch(() => null);
    if (!r) return setSaving("failed");
    if (r.saved) clearKey(HOST_KEY);
    router.push(r.to);
  };
  const next = () => {
    if (saving === "now") return;
    if (need) {
      setTried(step);
      return showNeed(need);
    }
    if (step === 5) return void leave();
    go(step === 2 && event ? 4 : step + 1);
  };

  const screen = SCREEN[step || Math.min(5, asked)] ?? "kind";
  const { step: n, total } = stepOf(screen, d?.type ?? null, road);
  const title = { kind: th("type.title"), basics: t("basicsTitle"), first: d?.type && d.type !== "event" ? t(`firstTitle.${d.type}`) : "", photos: tp("title"), states: ts("title") }[screen as "kind"];

  return (
    <>
      <header className="pt-safe sticky top-0 z-20 bg-bg">
        <div className="mx-auto flex min-h-14 max-w-lg items-center gap-1.5 pr-2 pl-4">
          <Link href={backTo} prefetch={false} onClick={back} aria-label={tc("back")} className="pressable -ml-2 grid size-11 place-items-center rounded-pill text-ink">
            <ArrowLeft className="size-6" aria-hidden />
          </Link>
          {children}
        </div>
      </header>
      <main ref={main} tabIndex={-1} className="mx-auto max-w-lg px-4 pb-44 outline-none" aria-busy={!step || undefined}>
        <SetupSteps screen={screen} step={n} total={total} />
        {/* Only the screen's own part moves in: a moving parent would pin the bottom bar to it. */}
        <div key={step} className="step-enter mt-4 space-y-4">
          {/* F2: on the name screen the sign stands right above the name box (in Basics), where she looks while she types. */}
          {step > 2 && d?.type && <SoFar d={d} first={first} />}
          {title && <h1 className="font-display text-h1 text-ink">{title}</h1>}
          {step === 1 && (
            <Kind
              chosen={d?.type ?? null}
              events={events}
              fresh={fresh}
              onPick={(k) => {
                const base = d ?? newHostDraft(accountTower);
                if (base.type !== k) saveHostDraft(withKind(base, k));
                go(2);
              }}
            />
          )}
          {step === 2 && d?.type && <Basics d={d} type={d.type} update={update} homeTower={homeTower} first={first} tried={tried === 2} refuse={refuse} />}
          {step === 3 && d?.type && (
            <>
              <p className="-mt-2 text-body text-ink-2">{t("firstNote")}</p>
              <First
                type={d.type}
                value={d.first}
                tried={tried === 3}
                refused={d.type === "class" ? null : refuse(d.first.item)}
                onChange={(patch) => {
                  const first = { ...d.first, ...patch };
                  update({ first, audience: audienceOf(d.type!, first, d.audience) });
                }}
              />
            </>
          )}
          {step === 4 && d && <PhonePhotos draft={d.id} guest={road.guest} onCount={count} need={tried === 4 ? words : null} />}
          {step === 5 && d?.type && <States type={d.type} value={d.answers} missing={tried === 5 ? line : null} onChange={(answers) => update({ answers })} />}
        </div>
      </main>
      {step > 1 && (
        <SetupFoot
          label={saving === "now" ? t("saving") : t("next")}
          ready={!need}
          busy={saving === "now"}
          problem={saving === "failed" ? t("saveFailed") : null}
          onNext={next}
          later={step === 4 ? { label: t("later"), onClick: () => go(5), gone: !need } : undefined}
          note={step === 5 && road.guest ? t("signInNext") : undefined}
        />
      )}
    </>
  );
}

/** Another kind of page: what was answered for the old kind goes, the place stays. */
function withKind(d: HostDraft, type: BusinessType): HostDraft {
  return { ...d, type, category: null, categoryOther: "", name: d.nameIsSuggested ? "" : d.name, first: emptyFirst, answers: {}, audience: asksAudience(type) ? d.audience : ["everyone"] };
}
