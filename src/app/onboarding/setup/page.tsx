import { withWords } from "@/i18n/words";
import { Check, CheckCircle2 } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { OnboardingBar } from "@/components/aangan/onboarding/OnboardingBar";
import { PhotoSending } from "@/components/aangan/onboarding/PhotoSending";
import { PageSoFar } from "@/components/aangan/onboarding/PageSoFar";
import { signWords } from "@/components/aangan/sign/MySign";
import { SetupCount, SetupSteps } from "@/components/aangan/onboarding/SetupSteps";
import { buttonVariants } from "@/components/ui/button";
import type { Account } from "@/lib/auth/account";
import { accountOrGuest } from "@/lib/auth/guard";
import { loadCatalogMine } from "@/lib/catalog/load";
import { loadFoodStatus, loadMenu } from "@/lib/food/load";
import { DECLARATION_LINES } from "@/lib/food/rules";
import { PAGE_COOKIE, hasToday, loadMyPages, loadPublishBlock, type MyPage } from "@/lib/host/load";
import { loadPhotoViews } from "@/lib/host/photo-views";
import type { PublicBatch } from "@/lib/host/public";
import { PHOTO_MIN, last4 } from "@/lib/host/rules";
import { labelsFrom } from "@/lib/host/timings";
import { HOST_AGREEMENT_VERSION } from "@/lib/legal/config";
import type { Category } from "@/lib/onboarding/catalog";
import { loadSetup, type SetupState } from "@/lib/onboarding/save";
import { SETUP_PATH, nextScreen, parseRoad, roadCode, screensFor, stepOf, type Road, type Screen } from "@/lib/onboarding/setup";
import { batchWhen } from "@/lib/roster/format";
import { loadBatches } from "@/lib/roster/load";
import { rangeText } from "@/lib/rules/age-range";
import { rupees } from "@/lib/rules/money";
import { createSupabaseServer } from "@/lib/supabase/server";
import { loadFlatView } from "@/lib/verification/load";
import { PhotoRules } from "../host/steps/PhotoRules";
import { Preview } from "./Preview";
import { FirstStep, FlatStep, FoodStep, JustNext, PhotosStep, SendStep, StatesStep } from "./Steps";

export const metadata = { title: "Your new page" };
export const dynamic = "force-dynamic";

const STEPS: readonly Screen[] = ["first", "photos", "states", "flat", "food", "send"];

/**
 * R4a · Becoming a host, the part after sign-in: the page is saved, and these screens finish it: your flat, for food the
 * FSSAI number with the six lines, then "Check and send". An older draft also finds here what it never was asked for.
 * The database says what is left (my_setup); an address without a screen opens the first one that still needs something.
 */
async function SetupPage({ searchParams }: { searchParams: Promise<{ s?: string; r?: string }> }) {
  const sp = await searchParams;
  const account = await accountOrGuest();
  if (!account) redirect("/onboarding/host");
  const supabase = await createSupabaseServer();
  const [pages, states, jar] = await Promise.all([loadMyPages(supabase), loadSetup(supabase), cookies()]);
  const chosen = jar.get(PAGE_COOKIE)?.value ?? pages[0]?.id;
  const state = states.find((x) => x.id === chosen) ?? states[0];
  const page = pages.find((p) => p.id === state?.id);
  if (!state || !page) redirect(pages.length ? "/host" : "/onboarding/host");
  if (state.sent_at || state.was_live) {
    if (sp.s !== "sent" || !state.sent_at) redirect("/host");
    return <Sent page={page} />;
  }

  const road: Road = parseRoad(sp.r) ?? { guest: false, flat: state.left.includes("flat") };
  const r = `&r=${roadCode(road)}`;
  const screen = STEPS.find((x) => x === sp.s);
  const possible = screensFor(page.type, road).filter((x) => STEPS.includes(x) && (x !== "first" || state.left.includes("first")));
  if (!screen || !possible.includes(screen)) redirect(`${SETUP_PATH}?s=${nextScreen(state.left)}${r}`);
  const i = possible.indexOf(screen);
  // On to the next screen that needs something; what is answered already is not shown again.
  const after = possible.slice(i + 1).find((x) => x === nextScreen(state.left, possible.slice(0, i + 1))) ?? "send";
  const to = `${SETUP_PATH}?s=${after}${r}`;
  const back = i > 0 ? `${SETUP_PATH}?s=${possible[i - 1]}${r}` : "/host";
  const { step, total } = stepOf(screen, page.type, road);

  const [t, tcat, tflat, tphotos, tstates] = await Promise.all([getTranslations("setup"), getTranslations("hostCategories"), getTranslations("flat"), getTranslations("photos"), getTranslations("states")]);
  const tpub = await getTranslations("pub");
  const first = (account.fullName ?? "").trim().split(/\s+/)[0] ?? "";
  const category = page.category === "other" ? (page.category_other ?? "") : tcat(page.category as Category);
  const kind = page.type === "event" ? "class" : page.type;
  const title = { first: t(`firstTitle.${kind}`), photos: tphotos("title"), states: tstates("title"), flat: tflat("title"), food: t("step.foodTitle"), send: t("step.sendTitle") }[screen as "first"];

  return (
    <>
      <OnboardingBar backHref={back} skip={false} />
      <main className="mx-auto max-w-lg px-4 pb-44">
        <SetupSteps screen={screen} step={step} total={total} />
        <div className="step-fade mt-4 space-y-4">
          {screen !== "send" && <PageSoFar type={page.type} category={page.category} seed={page.id} over={t("soFar")} name={page.name} empty="" by={[first ? tpub("by", { name: first }) : "", (await signWords(page)).place].filter(Boolean).join(" · ")} facts={await factsOf(page, category)} />}
          {screen !== "photos" && <PhotoSending pages={[page.id]} />}
          <h1 className="font-display text-h1 text-ink">{title}</h1>
          {screen === "first" && (
            <>
              <p className="-mt-2 text-body text-ink-2">{t("firstNote")}</p>
              <FirstStep page={page.id} type={page.type} to={to} />
            </>
          )}
          {screen === "photos" && <Photos page={page} state={state} to={to} />}
          {screen === "states" && <StatesStep page={page.id} type={page.type} saved={page.host_answers ?? {}} to={to} />}
          {screen === "flat" && <Flat account={account} page={page} to={to} />}
          {screen === "food" && <Food page={page} to={to} />}
          {screen === "send" && <Send account={account} page={page} state={state} category={category} road={r} />}
        </div>
      </main>
    </>
  );
}

/** The same line the phone showed before sign-in: what it is, the first batch or thing on the list, and its price. */
async function factsOf(page: MyPage, category: string): Promise<string[]> {
  const [supabase, tr, tw] = await Promise.all([createSupabaseServer(), getTranslations("roster"), getTranslations("when")]);
  if (page.type === "class") {
    const b = (await loadBatches(supabase, page.id).catch(() => []))[0];
    if (!b) return [category];
    const days = labelsFrom((k, v) => tw(k as never, v as never));
    return [category, batchWhen(b.days, b.start_time.slice(0, 5), b.end_time.slice(0, 5), days), b.age_band === "adults" ? tr("adults") : tr("ages", { band: rangeText(b.age_band, b.age_band_to) }), `${rupees(b.fee_amount * 100)} ${tr(`perCycle.${b.fee_cycle}`)}`];
  }
  const thing = page.type === "food" ? (await loadMenu(supabase, page.id))[0] : page.type === "event" ? null : (await loadCatalogMine(supabase, page.id)).items[0];
  return thing ? [category, thing.name, rupees(thing.price)] : [category];
}

async function Photos({ page, state, to }: { page: MyPage; state: SetupState; to: string }) {
  const [supabase, t] = await Promise.all([createSupabaseServer(), getTranslations("setup")]);
  const views = await loadPhotoViews(supabase, page.id);
  return (
    <div className="space-y-4" data-need="photos">
      <PhotoRules />
      <PhotosStep pageId={page.id} photos={views} paused={false} />
      {views.length < PHOTO_MIN && <PhotoRules.Ideas />}
      <JustNext to={to} need={state.left.includes("photos") ? t("need.photos", { n: PHOTO_MIN - state.photos }) : null} />
    </div>
  );
}

async function Flat({ account, page, to }: { account: Account; page: MyPage; to: string }) {
  const [t, ts, view] = await Promise.all([getTranslations("flat"), getTranslations("setup"), loadFlatView(account)]);
  if (view.state === "review" || view.state === "confirmed")
    return (
      <>
        <p className="flex items-start gap-2 text-body text-ink" data-testid="flat-done">
          <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-success" aria-hidden />
          <span className="min-w-0 break-words">{view.state === "confirmed" ? t("confirmedBody", { flat: view.flatNo }) : ts("step.flatDone")}</span>
        </p>
        <JustNext to={to} need={null} />
      </>
    );
  return (
    <>
      <p className="-mt-2 text-body text-ink-2">
        <b className="font-semibold text-ink">{ts("step.flatWhy")}</b> {t("intro")}
      </p>
      {view.state === "rejected" && (
        <p className="break-words text-body text-danger">
          {t("rejectedBody", { reason: t(`reason.${view.reason}`) })} {view.note && t("note", { note: view.note })}
        </p>
      )}
      <FlatStep initialTower={account.profile.tower?.code ?? page.tower?.code ?? null} to={to} />
      <p className="text-small text-ink-3">{t("privacy")}</p>
    </>
  );
}

async function Food({ page, to }: { page: MyPage; to: string }) {
  const supabase = await createSupabaseServer();
  const [t, ts, status, locale] = await Promise.all([getTranslations("food"), getTranslations("setup"), loadFoodStatus(supabase, page.id), getLocale()]);
  const day = status?.declared_at ? new Intl.DateTimeFormat(locale === "hi" ? "hi-IN" : "en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" }).format(new Date(status.declared_at)) : null;
  const why = status?.fssai_status === "rejected" ? [t("statusRejected", { reason: status.reason ? t(`reason.${status.reason}`) : "" }), status.reason_note].filter(Boolean).join(" ") : null;
  return (
    <>
      <p className="-mt-2 text-body text-ink-2">{ts("step.foodWhy")}</p>
      <FoodStep page={page.id} status={status?.fssai_status ?? "none"} number={status?.fssai_no ?? null} note={why} agreedOn={day} lines={Array.from({ length: DECLARATION_LINES }, (_, n) => t(`decl${n + 1}` as "decl1"))} to={to} />
    </>
  );
}

async function Send({ account, page, state, category, road }: { account: Account; page: MyPage; state: SetupState; category: string; road: string }) {
  const supabase = await createSupabaseServer();
  const [t, tb, tl, tpub, tp, photos, batches, menu, catalog, block] = await Promise.all([
    getTranslations("setup"),
    getTranslations("bio"),
    getTranslations("legalDoc.host"),
    getTranslations("publish"),
    getTranslations("page"),
    loadPhotoViews(supabase, page.id),
    page.type === "class" ? loadBatches(supabase, page.id).catch(() => []) : [],
    page.type === "food" ? loadMenu(supabase, page.id) : null,
    page.type === "service" || page.type === "made" ? loadCatalogMine(supabase, page.id) : null,
    loadPublishBlock(supabase),
  ]);
  const blocked = page.stop_reason ? (block ?? "stopped") : block;
  const kind = page.type === "event" ? "class" : page.type;
  const href = (s: Screen) => `${SETUP_PATH}?s=${s}${road}`;
  const LEFT: Record<string, { label: string; href: string }> = {
    first: { label: t(`left.first.${kind}`), href: href("first") },
    photos: { label: t("left.photos", { n: Math.max(1, PHOTO_MIN - state.photos) }), href: href("photos") },
    states: { label: t("left.states"), href: href("states") },
    mobile: { label: t("left.mobile"), href: `/host/mobile?next=${SETUP_PATH}` },
    flat: { label: t("left.flat"), href: href("flat") },
    fssai: { label: t("left.fssai"), href: href("food") },
    declaration: { label: t("left.declaration"), href: href("food") },
  };
  const digits = last4(account.phone);
  const shown: PublicBatch[] = batches
    .filter((b) => b.active)
    .map((b) => ({ name: b.name, days: b.days, start: b.start_time.slice(0, 5), end: b.end_time.slice(0, 5), day_times: b.day_times, age_band: b.age_band, age_band_to: b.age_band_to, fee: b.fee_amount, cycle: b.fee_cycle, seats_left: b.seats_left, full: b.seats_left <= 0 }));
  return (
    <>
      <p className="-mt-2 text-body text-ink-2">{t("step.sendIntro")}</p>
      <Preview
        page={page}
        category={category}
        host={(account.fullName ?? "").trim().split(/\s+/)[0] ?? ""}
        photos={photos}
        batches={shown}
        menu={menu?.filter((m) => m.on) ?? null}
        catalog={catalog ? { ...catalog, items: catalog.items.filter((x) => x.on) } : null}
      />
      <SendStep
        page={page.id}
        type={page.type}
        bio={page.bio ?? ""}
        suggestions={(["s1", "s2", "s3", "s4"] as const).map((k) => tb(`templates.${page.type}.${k}`, { category: category.toLowerCase() }))}
        timings={page.timings}
        askWhen={page.type !== "class" && (state.left.includes("when") || !!page.timings)}
        left={state.left.flatMap((k) => (LEFT[k] ? [{ key: k, ...LEFT[k] }] : []))}
        blocked={blocked ? { text: tpub(blocked), link: blocked === "leaving" ? tpub("leavingLink") : tp("askAbout"), href: blocked === "leaving" ? "/profile/delete" : "/profile/help#ask" } : null}
        agreement={state.left.includes("agreement") ? { version: HOST_AGREEMENT_VERSION, lines: (["s1", "s2", "s3", "s4", "s5", "s6"] as const).map((k) => tl(k)) } : null}
        facts={[digits ? tpub("contact", { last4: digits }) : tpub("contactNone"), tpub("towerOnly"), tpub("free")]}
      />
    </>
  );
}

/** "Sent for checking": one tick with a ring, what happens now, and one useful thing to do meanwhile. */
async function Sent({ page }: { page: MyPage }) {
  const t = await getTranslations("setup.sent");
  const open = hasToday(page);
  const go = page.type === "class" ? { href: "/host/students", label: t("next.class") } : page.type === "food" ? { href: "/host/food/orders/new", label: t("next.food") } : { href: open ? "/host/today" : "/host", label: t(open ? "next.other" : "next.event") };
  return (
    <>
      <OnboardingBar skip={false} />
      <main className="mx-auto flex min-h-[70dvh] max-w-lg flex-col items-center justify-center px-6 pt-6 pb-12 text-center" data-testid="setup-sent">
        <SetupCount screen="sent" />
        <span aria-hidden className="tick-in grid size-24 place-items-center rounded-pill bg-success text-white ring-8 ring-success-tint">
          <Check className="size-12" strokeWidth={3} />
        </span>
        <h1 className="mt-6 font-display text-h1 text-ink" role="status">
          {t("title")}
        </h1>
        <p className="mt-2 text-body text-ink-2">{t(page.type === "food" ? "bodyFood" : "body")}</p>
        <p className="mt-1 text-body text-ink-2">{t("then")}</p>
        <Link href={go.href} prefetch={false} className={buttonVariants({ className: "mt-8 w-full" })} data-testid="sent-next">
          {go.label}
        </Link>
        <Link href="/host" prefetch={false} className="pressable mt-2 inline-flex min-h-11 items-center text-body font-semibold text-brand">
          {t("next.event")}
        </Link>
        <p className="mt-6 text-small text-ink-2" data-testid="advanced-hint">{t("extra")}</p>
      </main>
    </>
  );
}

export default withWords("app/onboarding/setup/page", SetupPage);
