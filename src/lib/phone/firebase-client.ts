import { getApps, initializeApp } from "firebase/app";
import {
  type Auth,
  type ConfirmationResult,
  deleteUser,
  inMemoryPersistence,
  initializeAuth,
  RecaptchaVerifier,
  signInWithPhoneNumber,
  signOut,
  type User,
} from "firebase/auth";
import { firebaseCode, mapConfirmError, mapSendError, supportCode } from "./errors";
import type { PhoneSender, SenderOptions } from "./types";

/**
 * Firebase phone sign-in in the browser. Loaded ONLY on the phone screens (dynamic import).
 * - initializeAuth with in-memory persistence and no popup/redirect code: smaller bundle, and no
 *   Firebase session is kept on the phone (Supabase is the only session).
 * - Invisible RecaptchaVerifier: required by Firebase even with reCAPTCHA SMS defense in ENFORCE
 *   mode; with SMS defense on, Firebase scores the request instead of showing a puzzle.
 * - SMS language follows the app language (auth.languageCode).
 */
let auth: Auth | null = null;

function getAuthOnce(o: SenderOptions): Auth {
  if (!auth) {
    const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
    const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
    const appId = process.env.NEXT_PUBLIC_FIREBASE_APP_ID;
    const authDomain = process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || `${projectId}.firebaseapp.com`;
    if (!apiKey || !projectId || !appId) throw Object.assign(new Error("Firebase not configured"), { code: "auth/operation-not-allowed" });
    const app = getApps()[0] ?? initializeApp({ apiKey, authDomain, projectId, appId });
    auth = initializeAuth(app, { persistence: inMemoryPersistence });
    if (o.testMode) auth.settings.appVerificationDisabledForTesting = true;
  }
  auth.languageCode = o.locale;
  return auth;
}

export function createFirebaseSender(o: SenderOptions): PhoneSender {
  let confirmation: ConfirmationResult | null = null;
  let verifier: RecaptchaVerifier | null = null;
  let holder: HTMLElement | null = null;
  let user: User | null = null;

  const dropVerifier = () => {
    try {
      verifier?.clear();
    } catch {
      // already cleared
    }
    holder?.remove();
    verifier = null;
    holder = null;
  };

  return {
    async send(phone) {
      try {
        const a = getAuthOnce(o);
        dropVerifier();
        // A fresh, empty, off-layout element per send (a used invisible widget can't be reused).
        holder = document.createElement("div");
        holder.setAttribute("aria-hidden", "true");
        holder.className = "recaptcha-holder";
        document.body.appendChild(holder);
        verifier = new RecaptchaVerifier(a, holder, { size: "invisible" });
        confirmation = await signInWithPhoneNumber(a, `+${phone}`, verifier);
        return { ok: true };
      } catch (e) {
        dropVerifier();
        confirmation = null;
        const m = mapSendError(firebaseCode(e));
        return { ok: false, reason: m.reason, event: m.event, detail: supportCode(e) };
      }
    },
    async confirm(code) {
      if (!confirmation) return { ok: false, reason: "expired", event: "code_expired" };
      try {
        const cred = await confirmation.confirm(code);
        user = cred.user;
        const idToken = await cred.user.getIdToken();
        return { ok: true, idToken };
      } catch (e) {
        const m = mapConfirmError(firebaseCode(e));
        return { ok: false, reason: m.reason, event: m.event };
      }
    },
    async discard() {
      confirmation = null;
      dropVerifier();
      const u = user;
      user = null;
      // Best effort: delete the Firebase account so Firebase keeps no phone numbers. If the project
      // doesn't allow self-delete, just sign out (in-memory anyway).
      if (u) await deleteUser(u).catch(() => undefined);
      if (auth) await signOut(auth).catch(() => undefined);
    },
  };
}
