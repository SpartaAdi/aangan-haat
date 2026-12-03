import { Download } from "lucide-react";
import { createTranslator } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import { TopBar } from "@/components/aangan/TopBar";
import { Button } from "@/components/ui/button";
import { resolveLocale, type Locale } from "@/i18n/config";
import { accountOrGuest } from "@/lib/auth/guard";
import { loadMyPage } from "@/lib/host/load";
import { qrBits, qrSvg } from "@/lib/host/qr";
import { posterNameSize, qrTarget, shortPageUrl } from "@/lib/host/rules";
import { appOrigin } from "@/lib/site";
import { createSupabaseServer } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { BackToPage } from "../BackToPage";
import { SavePoster } from "./SavePoster";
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
  const [ts, appLocale, origin, sp] = await Promise.all([getTranslations("posterScreen"), getLocale(), appOrigin(), searchParams]);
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
    place,
    scan: tp("scan"),
    contact: tp("contact"),
    url: tp("orType", { url: shortUrl }),
    preview: preview ? tp("preview") : null,
    qrBits: bits.bits,
    qrSize: bits.size,
  };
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
            <p className="text-micro uppercase tracking-micro text-ink-3">{ts("language")}</p>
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
            <div className="poster-band" aria-hidden />
            {preview && (
              <div className="poster-preview" data-testid="poster-preview-mark">
                <span>{tp("preview")}</span>
              </div>
            )}
            <div className="poster-in">
              <p className="poster-brand">{tp("brand")}</p>
              <p className="poster-society">{tp("society")}</p>
              <p className="poster-cat">{category}</p>
              <h1 className="poster-name" style={{ fontSize: `${posterNameSize(page.name)}cqw` }} data-testid="poster-name">
                {page.name}
              </h1>
              <p className="poster-place">{place}</p>
              {/* Made on the server by our own code from our own address: safe to inline. */}
              <div className="poster-qr" role="img" aria-label={tp("scan")} data-testid="poster-qr" dangerouslySetInnerHTML={{ __html: qr }} />
              <p className="poster-scan">{tp("scan")}</p>
              <p className="poster-contact">{tp("contact")}</p>
              <p className="poster-url">{spec.url}</p>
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
