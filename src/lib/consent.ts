/**
 * Account-level consent at sign-up (DESIGN.md §5.5, Legal Pack): adult declaration and
 * Terms of Use + Privacy Notice (both required), alerts about my classes and orders (optional, off).
 * Child-related consents (class photos, batch-mate visibility) are asked per child on the
 * add-a-child screens (S10, Legal Pack screens D/E), never at sign-up.
 *
 * Wording lives in messages/*.json under consent.<version>. Bump CONSENT_VERSION whenever it
 * changes: people are asked again, and the log keeps which wording each decision was made on.
 * TODO(legal, S12): replace the "draft-1" wording with the Legal Pack text.
 */
export const CONSENT_VERSION = "draft-1";

export const CONSENT_PURPOSES = ["adult_declaration", "terms_privacy", "alerts"] as const;
export type ConsentPurpose = (typeof CONSENT_PURPOSES)[number];

/** Must be granted to have an account. */
export const REQUIRED_PURPOSES: readonly ConsentPurpose[] = ["adult_declaration", "terms_privacy"];
/** Optional, default OFF. Changeable anytime in Profile → Your choices. */
export const OPTIONAL_PURPOSES = ["alerts"] as const satisfies readonly ConsentPurpose[];
export type OptionalPurpose = (typeof OPTIONAL_PURPOSES)[number];

export type ConsentRow = { purpose: string; granted: boolean; text_version: string };

/** True when the latest decisions grant every required purpose on the current wording. */
export function hasRequiredConsent(current: ConsentRow[], version: string = CONSENT_VERSION): boolean {
  return REQUIRED_PURPOSES.every((p) => current.some((c) => c.purpose === p && c.granted && c.text_version === version));
}
