import "server-only";
import { createTranslator } from "next-intl";
import messages from "@messages/admin.en.json";
import serverMessages from "@messages/admin.server.en.json";

/**
 * Admin console strings (English only, per Aditya). They live in their own file so they never ship
 * with resident pages. (Since F3 a resident page sends only its own word groups anyway: src/i18n/words.tsx.)
 */
export const adminT = createTranslator({ locale: "en", messages, namespace: "admin" });
export type AdminT = typeof adminT;

/**
 * S13g2: admin strings that no client component reads. admin.en.json goes to the browser whole with client-t.ts (drafts,
 * import, requests), so new words go here instead, and a client component gets the few it needs as props.
 */
export const adminST = createTranslator({ locale: "en", messages: serverMessages, namespace: "admin" });

export const adminDate = (iso: string) =>
  new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" }).format(new Date(iso));
