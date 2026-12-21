/**
 * Account-level consent at sign-up (DESIGN.md §5.5, Legal Pack): adult declaration and
 * Terms of Use + Privacy Notice (both required), alerts about my classes and orders (optional, off).
 * Child-related consents (class photos, batch-mate visibility) are asked per child on the
 * add-a-child screens (S10, Legal Pack screens D/E), never at sign-up.
 *
 * Wording lives in messages/*.json under consent.<version>. Bump CONSENT_VERSION whenever it
 * changes: people are asked again, and the log keeps which wording each decision was made on.
 * S7c: "pilot-1" = the pilot edition of the Legal Pack. S12b: "launch-1"; anyone who agreed to "draft-1" or "pilot-1"
 * re-accepts once (needsReaccept → /signin/updated), logged as new rows at the current wording.
 */
import { LEGAL_VERSION } from "@/lib/legal/config";

export const CONSENT_VERSION = LEGAL_VERSION;
/** S12b: only the current wording counts as agreed. */
export const ACCEPTED_CONSENT_VERSIONS: readonly string[] = [CONSENT_VERSION];
/** Earlier wordings: people who agreed to one of these see the one-time "We've updated our terms" screen. */
export const EARLIER_CONSENT_VERSIONS: readonly string[] = ["draft-1", "pilot-1"];

export const CONSENT_PURPOSES = ["adult_declaration", "terms_privacy", "alerts"] as const;
export type ConsentPurpose = (typeof CONSENT_PURPOSES)[number];

/** Must be granted to have an account. */
export const REQUIRED_PURPOSES: readonly ConsentPurpose[] = ["adult_declaration", "terms_privacy"];
/** Optional, default OFF. Changeable anytime in Profile → Your choices. */
export const OPTIONAL_PURPOSES = ["alerts"] as const satisfies readonly ConsentPurpose[];
export type OptionalPurpose = (typeof OPTIONAL_PURPOSES)[number];

export type ConsentRow = { purpose: string; granted: boolean; text_version: string };

/** True when the latest decisions grant every required purpose on an accepted wording. */
export function hasRequiredConsent(current: ConsentRow[], versions: readonly string[] = ACCEPTED_CONSENT_VERSIONS): boolean {
  return REQUIRED_PURPOSES.every((p) => current.some((c) => c.purpose === p && c.granted && versions.includes(c.text_version)));
}

/**
 * S12b re-accept: every required purpose was granted, but not all on the current wording (some only on an
 * earlier one). Such a person sees "We've updated our terms" once; nobody else does.
 */
export function needsReaccept(current: ConsentRow[]): boolean {
  if (hasRequiredConsent(current)) return false;
  return hasRequiredConsent(current, [...EARLIER_CONSENT_VERSIONS, ...ACCEPTED_CONSENT_VERSIONS]);
}
