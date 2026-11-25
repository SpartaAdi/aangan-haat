import { render, type RenderOptions } from "@testing-library/react";
import { LazyMotion, domAnimation } from "motion/react";
import { NextIntlClientProvider } from "next-intl";
import type { ReactElement, ReactNode } from "react";
import en from "@messages/en.json";
import hi from "@messages/hi.json";
import type { Locale } from "@/i18n/config";

/** Renders with translations + motion features, like the real app shell (rerender keeps them). */
export function renderWithIntl(ui: ReactElement, { locale = "en", ...options }: RenderOptions & { locale?: Locale } = {}) {
  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <NextIntlClientProvider locale={locale} messages={locale === "hi" ? hi : en} timeZone="Asia/Kolkata">
        <LazyMotion features={domAnimation}>{children}</LazyMotion>
      </NextIntlClientProvider>
    );
  }
  return render(ui, { wrapper: Wrapper, ...options });
}
