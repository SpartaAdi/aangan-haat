import "server-only";
import { createTranslator } from "next-intl";
import messages from "@messages/admin.en.json";

/**
 * Admin console strings (English only, per Aditya). They live in their own file so they never ship
 * with resident pages (the app's NextIntlClientProvider sends all of en.json/hi.json to the browser).
 */
export const adminT = createTranslator({ locale: "en", messages, namespace: "admin" });
export type AdminT = typeof adminT;

export const adminDate = (iso: string) =>
  new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" }).format(new Date(iso));
