import { cookies } from "next/headers";
import { getRequestConfig } from "next-intl/server";
import { isLocale, LOCALE_COOKIE, resolveLocale } from "./config";

export default getRequestConfig(async ({ locale: asked }) => {
  // S13d2: `getTranslations({ locale })` asks for one text in a language of its own (a message to someone else, whatever
  // the screen's language). It used to be ignored, so a host on a Hindi screen could only invite a parent in Hindi.
  const locale = isLocale(asked) ? asked : resolveLocale((await cookies()).get(LOCALE_COOKIE)?.value);
  const messages = (await import(`../../messages/${locale}.json`)).default;
  return { locale, messages, timeZone: "Asia/Kolkata" };
});
