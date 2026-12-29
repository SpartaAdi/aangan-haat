import { Download } from "lucide-react";
import { createTranslator } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import { TopBar } from "@/components/aangan/TopBar";
import { Toran } from "@/components/aangan/Toran";
import { Button } from "@/components/ui/button";
import { resolveLocale, type Locale } from "@/i18n/config";
import { accountOrGuest } from "@/lib/auth/guard";
import { usedTool } from "@/lib/host/features";
import { loadMyPage } from "@/lib/host/load";
import { qrBits, qrSvg } from "@/lib/host/qr";
import { posterNameSize, posterQrSize, qrTarget, shortPageUrl } from "@/lib/host/rules";
import { appOrigin } from "@/lib/site";
import { createSupabaseServer } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { BackToPage } from "../BackToPage";
import { SavePoster } from "./SavePoster";
import { PromptCopy } from "./PromptCopy";
import { posterPrompts, PROMPT_KINDS } from "@/lib/host/prompts";
import { labelsFrom, timingsLine } from "@/lib/host/timings";
import { dayDate } from "@/lib/attendance/format";
import { indiaToday } from "@/lib/attendance/rules";
import { batchWhen, newTimesFrom } from "@/lib/roster/format";
import { loadBatchTimes } from "@/lib/roster/load";
import { loadMenu } from "@/lib/food/load";
import { loadCatalogMine } from "@/lib/catalog/load";
import "./poster.css";

export const metadata = { title: "Poster" };
export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ lang?: string }> };

/**
 * Your page → Poster (S4b). A printable A5 poster in English or Hindi (picked here, apart from the app's
 * language): page name, category, tower, the QR and "Scan to see the page". Never a phone number, a flat
 * or a surname. The QR holds /p/<code>?s=qr — no name part, so a renamed page never breaks a poster.
 * Previews put "Preview — don't print" across the poster (their address stops working later).
 */
export default async function PosterPage({ searchParams }: Props) {
  const account = await accountOrGuest();
  if (!account) redirect("/signin?as=host&next=/host/poster");
  const supabase = await createSupabaseServer();
  const page = await loadMyPage(supabase);
  if (!page) redirect("/onboarding/host");
  const [ts, appLocale, origin, sp] = await Promise.all([getTranslations("posterScreen"), getLocale(), appOrigin(), searchParams, usedTool("poster")]);
  const lang: Locale = sp.lang === "hi" || sp.lang === "en" ? sp.lang : resolveLocale(appLocale);

  if (page.status !== "live") {
    return (
      <>
        <TopBar title={ts("title")} start={<BackToPage />} />
        <main className="step-enter mx-auto max-w-lg space-y-4 px-4 pt-2 pb-12">
          <p className="text-body text-ink-2" data-testid="poster-not-live">
            {ts("notLive")}
          </p>
          <Button asChild variant="secondary">
            <Link href="/host" prefetch={false}>
              {ts("back")}
            </Link>
          </Button>
        </main>
      </>
    );
  }

  // The poster's own language, whatever the app is set to.
  const messages = (await import(`../../../../messages/${lang}.json`)).default;
  const tp = createTranslator({ locale: lang, messages, namespace: "poster" });
  const tl = createTranslator({ locale: lang, messages, namespace: "listing" });
  const tc = createTranslator({ locale: lang, messages, namespace: "hostCategories" });
  const category = page.category === "other" ? (page.category_other ?? "") : tc(page.category as never);
  const place = page.location_kind === "clubhouse" ? tl("clubhouse") : tl("tower", { code: page.tower?.code ?? "" });
  const target = qrTarget(origin, page.page_code);
  const qr = await qrSvg(target);
  const bits = qrBits(target);
  const preview = process.env.VERCEL_ENV !== "production";
  const shortUrl = shortPageUrl(origin, page.page_code).replace(/^https?:\/\//, "");
  // Exactly what the screen shows, for the phone to draw the A5 PDF.
  const spec = {
    lang,
    brand: tp("brand"),
    society: tp("society"),
    category,
    name: page.name,
    nameSize: posterNameSize(page.name),
    qrBox: posterQrSize(page.name),
    place,
    scan: tp("scan"),
    contact: tp("contact"),
    url: tp("orType", { url: shortUrl }),
    preview: preview ? tp("preview") : null,
    qrBits: bits.bits,
    qrSize: bits.size,
  };
  // S13a Part 5 · "Create with AI": three prompts in the poster's language, filled from her page. Tower, never the flat.
  const tq = createTranslator({ locale: lang, messages, namespace: "prompts" });
  const tw = createTranslator({ locale: lang, messages, namespace: "when" });
  const L = labelsFrom((k, v) => tw(k as never, v as never));
  const [batches, menu, cat, fees] = await Promise.all([
    page.type === "class" ? loadBatchTimes(supabase, page.id) : Promise.resolve([]),
    page.type === "food" ? loadMenu(supabase, page.id) : Promise.resolve([]),
    page.type === "service" || page.type === "made" ? loadCatalogMine(supabase, page.id) : Promise.resolve(null),
    page.type === "class"
      ? supabase.from("batch").select("fee_amount").eq("business_id", page.id).eq("active", true).then((r) => ((r.data ?? []) as { fee_amount: number }[]).map((b) => b.fee_amount))
      : Promise.resolve([] as number[]),
  ]);
  const b0 = batches[0];
  // R3a: a new weekly time that starts next Monday says so here too.
  const from = b0 ? newTimesFrom(b0, indiaToday()) : null;
  const when = b0 ? [batchWhen(b0.days, b0.start_time, b0.end_time, L, b0.day_times), from ? tw("fromDay", { date: dayDate(from, lang) }) : ""].filter(Boolean).join(" · ") : page.timings ? timingsLine(page.timings, L) : page.timings_note;
  // Lowest price she charges (₹), from her own batches / menu / items; none → the line is left out.
  const paise = [...menu.filter((m) => m.on).map((m) => m.price), ...(cat?.items ?? []).filter((i) => i.on).map((i) => i.price)].filter((n) => n > 0);
  const rupeesFrom = fees.filter((n) => n > 0).length ? Math.min(...fees.filter((n) => n > 0)) : paise.length ? Math.round(Math.min(...paise) / 100) : null;
  const prompts = posterPrompts(
    { name: page.name, category, place, when: when || null, price: rupeesFrom ? `₹${rupeesFrom.toLocaleString("en-IN")}` : null },
    { t: (k, v) => tq(k as never, v as never) },
  );
  const langLink = (l: Locale) =>
    cn(
      "pressable inline-flex min-h-11 flex-1 items-center justify-center rounded-chip px-3 text-body font-semibold",
      lang === l ? "bg-brand text-white" : "bg-surface text-brand",
    );

  return (
    <>
      <TopBar title={ts("title")} start={<BackToPage />} className="poster-screen" />
      <main className="poster-page step-enter mx-auto max-w-lg space-y-4 px-4 pt-2 pb-12">
        <div className="poster-screen space-y-3">
          <p className="text-body text-ink-2">{ts("body")}</p>
          <p className="text-small text-ink-3">{ts("privacy")}</p>
          {preview && (
            <p className="rounded-card bg-surface p-3 text-small font-semibold text-danger shadow-card" data-testid="poster-preview-warn">
              {ts("previewWarn")}
            </p>
          )}
          <div role="group" aria-label={ts("language")} className="space-y-1.5">
            <p className="text-small font-semibold text-ink-2">{ts("language")}</p>
            <div className="flex gap-2 rounded-card bg-brand-tint p-1">
              <Link href="/host/poster?lang=en" replace scroll={false} prefetch={false} aria-current={lang === "en" ? "true" : undefined} className={langLink("en")} lang="en">
                {ts("langEn")}
              </Link>
              <Link href="/host/poster?lang=hi" replace scroll={false} prefetch={false} aria-current={lang === "hi" ? "true" : undefined} className={langLink("hi")} lang="hi">
                {ts("langHi")}
              </Link>
            </div>
          </div>
        </div>

        <div className="poster-frame">
          <article className="poster" lang={lang} data-testid="poster" aria-label={page.name}>
            <Toran className="poster-toran" />
            <div className="poster-in">
              <p className="poster-brand">{tp("brand")}</p>
              <p className="poster-society">{tp("society")}</p>
              <div className="poster-card">
                <p className="poster-cat">{category}</p>
                <h1 className="poster-name" style={{ fontSize: `${spec.nameSize}cqw` }} data-testid="poster-name">
                  {page.name}
                </h1>
                <p className="poster-place">{place}</p>
              </div>
              <div className="poster-middle">
                {spec.preview && <p className="poster-preview" data-testid="poster-preview-mark">{spec.preview}</p>}
                {/* Made on the server by our own code from our own address: safe to inline. */}
                <div className="poster-qr" style={{ width: `${spec.qrBox}cqw` }} role="img" aria-label={tp("scan")} data-testid="poster-qr" dangerouslySetInnerHTML={{ __html: qr }} />
                {spec.preview && <p className="poster-preview" aria-hidden>{spec.preview}</p>}
              </div>
              <div className="poster-words">
                <p className="poster-scan">{tp("scan")}</p>
                <p className="poster-contact">{tp("contact")}</p>
                <p className="poster-url">{spec.url}</p>
              </div>
            </div>
          </article>
        </div>

        <div className="poster-screen space-y-3">
          <SavePoster
            key={lang}
            spec={spec}
            fileName={`aangan-poster-${page.page_code}-${lang}.pdf`}
            title={`Aangan Haat poster ${page.page_code}`}
            labels={{ save: ts("save"), preparing: ts("preparing"), failed: ts("failed"), retry: ts("retry") }}
          />
          <p className="text-small text-ink-3">{ts("iphone")}</p>
          <p className="text-small text-ink-3">{ts("android")}</p>
          <p className="text-small text-ink-3">{ts("paper")}</p>
          <section className="space-y-3 pt-2" aria-labelledby="prompts-h" data-testid="ai-prompts">
            <h2 id="prompts-h" className="font-display text-h2 text-ink">{tq("title")}</h2>
            <p className="text-body text-ink-2">{tq("intro")}</p>
            <p className="text-small text-ink-3">{tq("privacy")}</p>
            {PROMPT_KINDS.map((k) => (
              <div key={k} className="space-y-2 rounded-card bg-surface p-4 shadow-card" data-testid={`prompt-${k}`}>
                <h3 className="text-body-strong text-ink">{tq(k)}</h3>
                <p className="break-words text-small text-ink-2" lang={lang} data-testid="prompt-text">{prompts[k]}</p>
                <PromptCopy text={prompts[k]} label={tq("copy")} done={tq("copied")} testId={`prompt-copy-${k}`} />
              </div>
            ))}
          </section>
          <h2 className="pt-2 font-display text-h2 text-ink">{ts("qrTitle")}</h2>
          <Button asChild variant="secondary">
            <a href="/host/qr?format=png" download data-testid="qr-png">
              <Download aria-hidden />
              {ts("png")}
            </a>
          </Button>
          <Button asChild variant="ghost">
            <a href="/host/qr?format=svg" download data-testid="qr-svg">
              <Download aria-hidden />
              {ts("svg")}
            </a>
          </Button>
        </div>
      </main>
    </>
  );
}
