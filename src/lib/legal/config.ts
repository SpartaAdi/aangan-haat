/**
 * S7c · The legal pages' version and the operator's contact details: one place, used by the three legal pages,
 * the consent screen (CONSENT_VERSION = LEGAL_VERSION) and the tests.
 *
 * The long legal text lives in content/legal/<version>/*.en.md (ARCHITECTURE.md §9, 11 Dec 2026). It refers to
 * these details as {{TOKENS}}, filled in at render time, so an email or a number is never typed twice.
 * The WhatsApp number is the one behind "Need help? WhatsApp Aditya" (NEXT_PUBLIC_HELP_WHATSAPP, HelpButton).
 */
import { SUPPORT_EMAIL } from "@/lib/society";

/** The wording every legal page shows and every new consent is logged against. */
export const LEGAL_VERSION = "pilot-1";
/**
 * "In effect from" (IST date). Set to the day the version reaches Production: Claude updates it in the merge
 * commit if the merge happens on another day (docs/STATE.md, S7c merge steps).
 */
export const LEGAL_EFFECTIVE_FROM = "2026-12-11";

export const LEGAL_PAGES = ["terms", "privacy", "contact"] as const;
export type LegalPage = (typeof LEGAL_PAGES)[number];
export const LEGAL_PATH: Record<LegalPage, string> = { terms: "/terms", privacy: "/privacy", contact: "/contact" };

export const OPERATOR = {
  name: "Aditya Singh",
  email: SUPPORT_EMAIL,
  /** Tower only, never a flat number (CLAUDE.md rule 10 applies to the operator too). */
  address: "Tower B2, Tulip Violet, Sector 69, Gurugram, Haryana",
  hours: "every day, 8 am – 10 pm (IST)",
} as const;
