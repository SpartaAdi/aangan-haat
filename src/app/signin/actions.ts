"use server";

import { revalidatePath } from "next/cache";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
import type { AuthFailure } from "@/lib/adapters/auth";
import { auth, currentStep, loadAccountFresh, readIntent } from "@/lib/auth/account";
import { INTENT_COOKIE, MOBILE_SKIP_COOKIE, ONBOARDED_COOKIE, STEP_PATH, TEXT_SIZE_COOKIE, safeNext, type SignInIntent } from "@/lib/auth/flow";
import { CONSENT_VERSION, OPTIONAL_PURPOSES, type OptionalPurpose } from "@/lib/consent";
import { asksAudience } from "@/lib/onboarding/catalog";
import { isDraftComplete, parseHostDraft, parseResident } from "@/lib/onboarding/local";
import { getTokenVerifier, phoneVerifyMode } from "@/lib/adapters/phone-verify";
import { allow, claimToken, clientIp, countEvent, countEventLater } from "@/lib/auth/phone-guard";
import { completeWithToken, type PhoneKind } from "@/lib/auth/phone-token";
import { normalizeIndianMobile } from "@/lib/rules/links";
import { passkeySignInOffered, type PasskeyFailure } from "@/lib/auth/passkey";
import { isCredentialJSON, isChallengeId, setPasskeyHint } from "@/lib/auth/passkey-server";
import { isLocalSupabase, supabaseConfig } from "@/lib/supabase/config";
import { createSupabaseServer } from "@/lib/supabase/server";
import { PAGE_COOKIE } from "@/lib/host/load";
import { PUSH_COOKIE } from "@/lib/push/cookie";

/** detail = short support code, shown in small print (never personal data). */
export type ActionResult = { ok: true; to?: string } | { ok: false; reason: AuthFailure; detail?: string };

/** What the phone kept before sign-in (tower, interests, ages, host draft) + text size. */
export type LocalAnswers = { resident: unknown; draft: unknown; textSize: "normal" | "large" };

const YEAR = 60 * 60 * 24 * 365;

async function cookieBase() {
  const h = await headers();
  const secure = h.get("x-forwarded-proto") === "https" || (h.get("origin") ?? "").startsWith("https://");
  return { path: "/", sameSite: "lax" as const, secure, httpOnly: true };
}

async function rememberIntent(as: unknown, next: unknown) {
  const intent: SignInIntent = { as: as === "host" ? "host" : "resident", next: safeNext(next) };
  (await cookies()).set(INTENT_COOKIE, JSON.stringify(intent), { ...(await cookieBase()), maxAge: 60 * 60 });
}

function notConfigured(): ActionResult | null {
  return supabaseConfig() ? null : { ok: false, reason: "not_configured" };
}

/**
 * Next screen after any successful step. When nothing is left to ask and the phone sent its saved
 * answers, save them right here and go straight to the destination: one round trip instead of
 * loading a separate "Saving…" page and calling the server again.
 */
async function nextPath(local?: LocalAnswers): Promise<string> {
  const account = await loadAccountFresh();
  if (!account) return "/signin";
  const step = await currentStep(account);
  if (step === "finish" && local) {
    const res = await completeSignIn(account, local);
    if (res.ok && res.to) return res.to;
  }
  return STEP_PATH[step];
}

const CODE = /^\d{6}$/;
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@]{2,}$/;

/** The VerifyNow actions below run only in the rollback mode (PHONE_VERIFY_PROVIDER=verifynow). */
function serverCodesOff(): ActionResult | null {
  return phoneVerifyMode().mode === "server" ? null : { ok: false, reason: "not_configured" };
}

// ---------- mobile, Firebase (default) ----------
async function finishWithToken(input: { idToken: string; phone: string }, kind: PhoneKind): Promise<ActionResult> {
  const nc = notConfigured();
  if (nc) return nc;
  let verifier;
  try {
    verifier = getTokenVerifier();
  } catch {
    return { ok: false, reason: "not_configured" };
  }
  // Fetch Google's public keys (cold server only) while the IP limit is checked. Only the keys:
  // the token itself is still checked after the IP limit, exactly as before.
  verifier.warm?.();
  const ip = clientIp(await headers());
  return completeWithToken(
    { idToken: input.idToken, typedPhone: input.phone, kind, ip },
    {
      verifier,
      allow,
      claimToken,
      // Counts only: written after the response so the sign-in doesn't wait on them.
      count: countEventLater,
      bridge: (phone, k) => auth().bridgePhone(phone, k),
      limitScale: isLocalSupabase(supabaseConfig()?.url) ? 100 : 1,
    },
  );
}

/** Firebase confirmed the code in the browser; the server checks its token, then opens the Supabase session. */
export async function completePhoneSignIn(input: { idToken: string; phone: string; as?: string; next?: string; local?: LocalAnswers }): Promise<ActionResult> {
  const res = await finishWithToken(input, "sms");
  // Set here, not at "Send": a cookie change re-renders the page and the code box would lose focus.
  if (res.ok) await rememberIntent(input.as, input.next);
  return res.ok ? { ok: true, to: await nextPath(input.local) } : { ok: false, reason: res.reason };
}

/** Same, for a Google / email account adding its mobile. */
export async function completeAddPhone(input: { idToken: string; phone: string; local?: LocalAnswers }): Promise<ActionResult> {
  if (!(await loadAccountFresh())) return { ok: false, reason: "unknown" };
  const res = await finishWithToken(input, "phone_change");
  return res.ok ? { ok: true, to: await nextPath(input.local) } : { ok: false, reason: res.reason };
}

// ---------- mobile, VerifyNow (rollback only; delete in S12) ----------
export async function sendPhoneCode(input: { phone: string; as?: string; next?: string }): Promise<ActionResult> {
  const nc = notConfigured() ?? serverCodesOff();
  if (nc) return nc;
  const phone = normalizeIndianMobile(input.phone);
  if (!phone) return { ok: false, reason: "invalid_input" };
  await rememberIntent(input.as, input.next);
  return auth().sendPhoneCode(phone);
}

export async function verifyPhoneCode(input: { phone: string; code: string; local?: LocalAnswers }): Promise<ActionResult> {
  const off = serverCodesOff();
  if (off) return off;
  const phone = normalizeIndianMobile(input.phone);
  if (!phone || !CODE.test(input.code)) return { ok: false, reason: "invalid_input" };
  const res = await auth().verifyPhoneCode(phone, input.code);
  return res.ok ? { ok: true, to: await nextPath(input.local) } : res;
}

// ---------- passkey sign-in (S2b) ----------
export type PasskeyStartResult = { ok: true; challengeId: string; options: Record<string, unknown> } | { ok: false; reason: PasskeyFailure; detail?: string };
export type PasskeyFinishResult = { ok: true; to: string } | { ok: false; reason: PasskeyFailure; detail?: string };

/** Nobody signed in yet: ask Supabase for a challenge. Per-IP limited. Never throws. */
export async function passkeySignInStart(): Promise<PasskeyStartResult> {
  if (!passkeySignInOffered() || !supabaseConfig()) return { ok: false, reason: "off" };
  try {
    const scale = isLocalSupabase(supabaseConfig()?.url) ? 100 : 1;
    if (!(await allow("pk_signin_ip", `ip:${clientIp(await headers())}`, 60 * scale, 3600))) return { ok: false, reason: "rate_limited" };
    return await auth().passkeySignInOptions();
  } catch {
    return { ok: false, reason: "failed", detail: "start_exception" };
  }
}

/** The phone signed the challenge: Supabase checks it and opens the session (httpOnly cookies). */
export async function passkeySignInFinish(input: { challengeId: string; credential: unknown; as?: string; next?: string; local?: LocalAnswers }): Promise<PasskeyFinishResult> {
  if (!passkeySignInOffered() || !supabaseConfig()) return { ok: false, reason: "off" };
  if (!isChallengeId(input.challengeId) || !isCredentialJSON(input.credential)) return { ok: false, reason: "failed", detail: "bad_request" };
  let res;
  try {
    res = await auth().passkeySignInVerify(input.challengeId, input.credential);
  } catch {
    res = { ok: false as const, reason: "failed" as const, detail: "verify_exception" };
  }
  if (!res.ok) {
    await countEvent("pk_signin_failed").catch(() => undefined);
    // Removed on our side but still on the phone: the BROWSER forgets the hint (clearing it here
    // would re-render /signin and wipe the one-line message before it is read).
    return { ok: false, reason: res.reason, detail: res.detail };
  }
  await countEvent("pk_signin_ok").catch(() => undefined);
  await setPasskeyHint();
  await rememberIntent(input.as, input.next);
  return { ok: true, to: await nextPath(input.local) };
}

// ---------- email ----------
export async function sendEmailCode(input: { email: string; as?: string; next?: string }): Promise<ActionResult> {
  const nc = notConfigured();
  if (nc) return nc;
  const email = input.email.trim().toLowerCase();
  if (!EMAIL.test(email)) return { ok: false, reason: "invalid_input" };
  await rememberIntent(input.as, input.next);
  return auth().sendEmailCode(email);
}

export async function verifyEmailCode(input: { email: string; code: string; local?: LocalAnswers }): Promise<ActionResult> {
  const email = input.email.trim().toLowerCase();
  if (!EMAIL.test(email) || !CODE.test(input.code)) return { ok: false, reason: "invalid_input" };
  const res = await auth().verifyEmailCode(email, input.code);
  return res.ok ? { ok: true, to: await nextPath(input.local) } : res;
}

// ---------- name ----------
export async function saveName(input: { first: string; last: string; local?: LocalAnswers }): Promise<ActionResult> {
  const first = input.first.trim().replace(/\s+/g, " ");
  const last = input.last.trim().replace(/\s+/g, " ");
  if (!first || first.length > 40 || last.length > 40) return { ok: false, reason: "invalid_input" };
  const account = await loadAccountFresh();
  if (!account) return { ok: true, to: "/signin" };
  const supabase = await createSupabaseServer();
  const { error } = await supabase.from("profile").update({ full_name: [first, last].filter(Boolean).join(" ") }).eq("id", account.session.userId);
  if (error) return { ok: false, reason: "unknown" };
  return { ok: true, to: await nextPath(input.local) };
}

/** Profile → Edit name (after sign-up). Same rules as the sign-up step; stays on Profile. */
export async function updateName(input: { first: string; last: string }): Promise<{ ok: boolean }> {
  const first = String(input.first ?? "").trim().replace(/\s+/g, " ");
  const last = String(input.last ?? "").trim().replace(/\s+/g, " ");
  if (!first || first.length > 40 || last.length > 40) return { ok: false };
  const account = await loadAccountFresh();
  if (!account) return { ok: false };
  const supabase = await createSupabaseServer();
  const { error } = await supabase.from("profile").update({ full_name: [first, last].filter(Boolean).join(" ") }).eq("id", account.session.userId);
  if (error) return { ok: false };
  revalidatePath("/", "layout");
  return { ok: true };
}

// ---------- consent ----------
export async function saveConsent(input: { adult: boolean; terms: boolean; alerts: boolean; local?: LocalAnswers }): Promise<ActionResult> {
  // Adults only, and the Terms + Privacy Notice must be accepted: both are hard requirements.
  if (input.adult !== true || input.terms !== true) return { ok: false, reason: "invalid_input" };
  const account = await loadAccountFresh();
  if (!account) return { ok: true, to: "/signin" };
  const locale = (await getLocale()) === "hi" ? "hi" : "en";
  const row = (purpose: string, granted: boolean) => ({ purpose, granted, text_version: CONSENT_VERSION, locale });
  const supabase = await createSupabaseServer();
  const { error } = await supabase
    .from("consent")
    .insert([row("adult_declaration", true), row("terms_privacy", true), row("alerts", input.alerts === true)]);
  if (error) return { ok: false, reason: "unknown" };
  return { ok: true, to: await nextPath(input.local) };
}

/** Profile → Your choices: each change is a new logged decision on the current wording. */
export async function updateChoice(input: { purpose: string; granted: boolean }): Promise<ActionResult> {
  if (!(OPTIONAL_PURPOSES as readonly string[]).includes(input.purpose)) return { ok: false, reason: "invalid_input" };
  const account = await loadAccountFresh();
  if (!account) return { ok: false, reason: "unknown" };
  const locale = (await getLocale()) === "hi" ? "hi" : "en";
  const supabase = await createSupabaseServer();
  const { error } = await supabase
    .from("consent")
    .insert({ purpose: input.purpose as OptionalPurpose, granted: input.granted === true, text_version: CONSENT_VERSION, locale });
  return error ? { ok: false, reason: "unknown" } : { ok: true };
}

// ---------- add mobile (Google / email accounts) ----------
export async function sendAddPhoneCode(input: { phone: string }): Promise<ActionResult> {
  const off = serverCodesOff();
  if (off) return off;
  const phone = normalizeIndianMobile(input.phone);
  if (!phone) return { ok: false, reason: "invalid_input" };
  return auth().sendAddPhoneCode(phone);
}

export async function verifyAddPhoneCode(input: { phone: string; code: string; local?: LocalAnswers }): Promise<ActionResult> {
  const off = serverCodesOff();
  if (off) return off;
  const phone = normalizeIndianMobile(input.phone);
  if (!phone || !CODE.test(input.code)) return { ok: false, reason: "invalid_input" };
  const res = await auth().verifyAddPhoneCode(phone, input.code);
  return res.ok ? { ok: true, to: await nextPath(input.local) } : res;
}

export async function skipMobile(local?: LocalAnswers): Promise<ActionResult> {
  const intent = await readIntent();
  if (intent.as === "host") return { ok: false, reason: "invalid_input" };
  (await cookies()).set(MOBILE_SKIP_COOKIE, "1", { ...(await cookieBase()), maxAge: YEAR });
  return { ok: true, to: await nextPath(local) };
}

// ---------- finish: sync what was kept on the phone ----------
export async function finishSignIn(input: LocalAnswers): Promise<ActionResult> {
  const account = await loadAccountFresh();
  if (!account) return { ok: true, to: "/signin" };
  const step = await currentStep(account);
  if (step !== "finish") return { ok: true, to: STEP_PATH[step] };
  return completeSignIn(account, input);
}

/** Saves what the phone kept and returns where to go. Database writes run in parallel. */
async function completeSignIn(account: NonNullable<Awaited<ReturnType<typeof loadAccountFresh>>>, input: LocalAnswers): Promise<ActionResult> {
  const supabase = await createSupabaseServer();
  const uid = account.session.userId;
  const intent = await readIntent();
  const resident = parseResident(input.resident);
  const draft = parseHostDraft(input.draft);
  const towerIds = new Map<string, number>();
  const codes = [resident.tower, draft?.tower].filter((c): c is string => !!c);
  if (codes.length) {
    const { data } = await supabase.from("tower").select("id, code").in("code", codes);
    for (const t of data ?? []) towerIds.set(t.code as string, t.id as number);
  }

  // Only write what changed (a returning person usually needs no writes at all).
  const locale = (await getLocale()) === "hi" ? "hi" : "en";
  const textSize = input.textSize === "large" ? "large" : "normal";
  const profileUpdate: Record<string, unknown> = {};
  if (account.profile.locale !== locale) profileUpdate.locale = locale;
  if (account.profile.text_size !== textSize) profileUpdate.text_size = textSize;
  if (resident.tower && towerIds.has(resident.tower)) profileUpdate.tower_id = towerIds.get(resident.tower);
  else if (!account.profile.tower_id && draft?.tower && towerIds.has(draft.tower)) profileUpdate.tower_id = towerIds.get(draft.tower);

  const writes: Array<PromiseLike<unknown>> = [];
  if (Object.keys(profileUpdate).length) writes.push(supabase.from("profile").update(profileUpdate).eq("id", uid));
  if (resident.interests.length || resident.ages.length || resident.noKids) {
    const prefs = { interests: resident.interests, kid_age_bands: resident.ages, no_kids: resident.noKids };
    writes.push(insertOrUpdate(supabase, "resident_prefs", { profile_id: uid, ...prefs }, prefs, "profile_id", uid));
  }

  let to = intent.next;
  let draftSave: Promise<unknown> | null = null;
  if (draft && isDraftComplete(draft)) {
    const first = (account.fullName ?? "").split(" ")[0] ?? "";
    const row = {
      id: draft.id,
      type: draft.type,
      category: draft.category,
      category_other: draft.category === "other" ? draft.categoryOther.trim() : null,
      name: draft.name.trim(),
      location_kind: draft.location,
      // S10c: a confirmed flat decides the tower of an "at home" page (the database refuses any other).
      tower_id:
        draft.location !== "tower"
          ? null
          : account.profile.flat_status === "verified" && account.profile.tower_id
            ? account.profile.tower_id
            : draft.tower
              ? (towerIds.get(draft.tower) ?? null)
              : null,
      audience: asksAudience(draft.type) ? draft.audience : ["everyone"],
    };
    if (draft.nameIsSuggested && first) row.name = await possessiveName(first, draft.name.trim());
    const { id: _id, ...fields } = row;
    // Host view needs the host role, which the database grants when the draft is saved: so this one waits.
    draftSave = insertOrUpdate(supabase, "business", row, fields, "id", draft.id).then(async (error) => {
      // S6c: a 4th page is refused by the database (3 per person) → the page list says why.
      if (error) {
        if (error.code === "P0005") to = "/host/pages?full=1";
        return;
      }
      await supabase.from("profile").update({ last_mode: "host" }).eq("id", uid);
      // S6c: the page just made becomes the one every host screen works on.
      (await cookies()).set(PAGE_COOKIE, draft.id, { ...(await cookieBase()), maxAge: YEAR });
      to = "/host";
    });
  } else if (intent.as === "host" && intent.next === "/") {
    // A host with nowhere else to go starts her page. One arriving from a claim link goes back to it.
    to = "/onboarding/host";
  }
  await Promise.all([...writes, ...(draftSave ? [draftSave] : [])]);

  const store = await cookies();
  const base = await cookieBase();
  store.set(ONBOARDED_COOKIE, "1", { ...base, maxAge: YEAR });
  store.set(TEXT_SIZE_COOKIE, input.textSize === "large" ? "large" : "normal", { ...base, httpOnly: false, maxAge: YEAR });
  store.delete(INTENT_COOKIE);
  return { ok: true, to };
}

/**
 * Insert, or update if the row already exists. (A plain upsert would also try to UPDATE the key
 * column, which the column grants deliberately don't allow.) Returns the error, if any.
 */
async function insertOrUpdate(
  supabase: Awaited<ReturnType<typeof createSupabaseServer>>,
  table: "business" | "resident_prefs",
  row: Record<string, unknown>,
  fields: Record<string, unknown>,
  key: string,
  value: string,
) {
  const { error } = await supabase.from(table).insert(row);
  if (!error) return null;
  if (error.code !== "23505") return error;
  const res = await supabase.from(table).update(fields).eq(key, value);
  return res.error;
}

async function possessiveName(first: string, page: string): Promise<string> {
  const { getTranslations } = await import("next-intl/server");
  const t = await getTranslations("host.basics");
  return t("ownedName", { first, page }).slice(0, 60);
}

// ---------- cancel a half-finished sign-up ----------
/**
 * "Cancel" on the name / consent / mobile screens. If the person never agreed to the consent screen,
 * nothing is kept: the half-made account is deleted (its profile and any draft go with it).
 * If they had agreed before (e.g. wording changed later), they are just signed out.
 */
export async function cancelSignIn(): Promise<void> {
  const account = await loadAccountFresh();
  if (account) {
    const neverAgreed = account.consents.length === 0;
    await auth().signOut();
    if (neverAgreed) {
      const { createSupabaseAdmin } = await import("@/lib/supabase/admin");
      await createSupabaseAdmin().auth.admin.deleteUser(account.session.userId);
    }
  }
  (await cookies()).delete(INTENT_COOKIE);
  redirect("/");
}

// ---------- session ----------
export async function signOut(): Promise<void> {
  if (supabaseConfig()) {
    // S8: this phone stops getting alerts for this account (its row goes while the session still exists).
    const store = await cookies();
    const pushId = store.get(PUSH_COOKIE)?.value;
    if (pushId && /^[0-9a-f-]{36}$/i.test(pushId)) {
      try {
        await (await createSupabaseServer()).rpc("push_unsubscribe_id", { p_id: pushId });
      } catch {
        // signing out must never fail because of this
      }
    }
    store.delete(PUSH_COOKIE);
    await auth().signOut();
  }
  redirect("/");
}
