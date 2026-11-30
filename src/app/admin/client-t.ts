import { createTranslator } from "next-intl";
import messages from "@messages/admin.en.json";

/**
 * Admin strings for client components under /admin only (English). Never import this from a
 * resident or host page: it would ship the admin file to phones.
 */
export const at = createTranslator({ locale: "en", messages, namespace: "admin" });
