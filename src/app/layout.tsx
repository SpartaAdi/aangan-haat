import type { Metadata, Viewport } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { cookies, headers } from "next/headers";
import { Suspense, type ReactNode } from "react";
// Self-hosted fonts (DESIGN.md §2). Each file carries unicode-range subsets, so phones download
// the Devanagari half only when Hindi (or ₹) is on screen.
import "@fontsource/mukta/400.css";
import "@fontsource/mukta/500.css";
import "@fontsource/mukta/600.css";
import "@fontsource/mukta/700.css";
import "@fontsource/baloo-2/700.css";
import "@fontsource/baloo-2/800.css";
import "./globals.css";
import "./wide.css";
import { AnalyticsPageview } from "@/components/aangan/AnalyticsPageview";
import { PerfTrace } from "@/components/aangan/PerfTrace";
import { SpeedInsightsTags } from "@/components/aangan/SpeedInsightsTags";
import { REPAIR_INLINE } from "@/lib/repair/inline";
import { speedInsightsEnabled } from "@/lib/perf/speed";
import { NONCE_HEADER } from "@/lib/security/csp";
import { ToasterLazy } from "@/components/aangan/ToasterLazy";
import { Words } from "@/i18n/words";
import { colors } from "@/design/tokens";
import { TEXT_SIZE_COOKIE } from "@/lib/auth/flow";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return {
    title: { default: t("title"), template: `%s · ${t("title")}` },
    description: t("description"),
    applicationName: "Aangan Haat",
    // Resident-only app: nothing is indexed (ARCHITECTURE.md §7).
    robots: { index: false, follow: false },
    appleWebApp: { capable: true, title: "Aangan Haat", statusBarStyle: "default" },
    formatDetection: { telephone: false },
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: colors.bg,
  colorScheme: "light",
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const locale = await getLocale();
  // Bigger text is read on the server so the very first paint is already the right size.
  const textSize = (await cookies()).get(TEXT_SIZE_COOKIE)?.value === "large" ? "large" : undefined;
  // Speed Insights on every screen (S9d; see src/lib/perf/speed.ts). Loads after the page appears; no app JS.
  const speed = speedInsightsEnabled();
  // S12b: this request's CSP nonce (src/proxy.ts); Next.js stamps its own scripts with it too.
  const nonce = (await headers()).get(NONCE_HEADER) ?? undefined;
  return (
    <html lang={locale} data-text={textSize}>
      <body>
        {/* F3 (A29): a page whose script file got lost fetches it once more and takes it in (src/lib/repair/inline.ts). First in the page. */}
        <script nonce={nonce} dangerouslySetInnerHTML={{ __html: REPAIR_INLINE }} />
        {/*
          R3a: iPhones (WebKit) draw nothing while a page's code is still loading, unless the page already holds a
          picture of more than 32 × 32 px; words don't count. On a slow connection the screen stayed white until all code
          was there, while Android showed it at once. This empty shape is that picture. Test: r3a-signup.spec.ts, R3a-4.
        */}
        <svg width="40" height="40" aria-hidden className="pointer-events-none absolute top-0 left-0 opacity-0" />
        {/* F3: only the words of the parts drawn here and of the screens "Something went wrong", "not here" and loading.
            Every page and layout brings its own (src/i18n/words.tsx). */}
        <Words screen="app/layout">
          {children}
          <ToasterLazy />
          <AnalyticsPageview />
          {speed && <SpeedInsightsTags nonce={nonce} />}
          {/* S9b: database timings for scripts/perf (off on Production). */}
          <Suspense fallback={null}>
            <PerfTrace />
          </Suspense>
        </Words>
      </body>
    </html>
  );
}
