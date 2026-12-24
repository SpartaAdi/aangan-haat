/**
 * The version of each child consent sentence the screens show (messages/*.json › consentChild). Change the words → a new
 * version here AND in the database (private.child_consent_version_ok / private.class_consent_version_ok); the test
 * beside this file fails until both languages match. Old versions stay on record in docs/legal/CHANGES-launch-1.md.
 */
export const TRIAL_CONSENT_VERSION = "child-1"; // consentChild.box
/** S-AUDIT 2a: consentChild.boxClass and boxClassNoName (invite link, "Yes, that's us", the one-time card). */
export const CLASS_CONSENT_VERSION = "child-5";
