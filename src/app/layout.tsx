import type { Metadata, Viewport } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
// Self-hosted fonts (DESIGN.md §2). Each file carries unicode-range subsets, so phones download
// the Devanagari half only when Hindi (or ₹) is on screen.
import "@fontsource/mukta/400.css";
import "@fontsource/mukta/500.css";
import "@fontsource/mukta/600.css";
import "@fontsource/mukta/700.css";
import "@fontsource/baloo-2/700.css";
import "@fontsource/baloo-2/800.css";
import "./globals.css";
import { AnalyticsPageview } from "@/components/aangan/AnalyticsPageview";
import { ToasterLazy } from "@/components/aangan/ToasterLazy";
import { colors } from "@/design/tokens";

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
  return (
    <html lang={locale}>
      <body>
        <NextIntlClientProvider>
          {children}
          <ToasterLazy />
          <AnalyticsPageview />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
