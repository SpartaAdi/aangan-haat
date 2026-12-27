"use server";

import { revalidatePath } from "next/cache";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
import { setLocale } from "@/i18n/actions";
import { LOCALE_COOKIE } from "@/i18n/config";
import type { AuthFailure } from "@/lib/adapters/auth";
import { auth, currentStep, loadAccountFresh, readIntent } from "@/lib/auth/account";
import { INTENT_COOKIE, MOBILE_SKIP_COOKIE, STEP_PATH, TEXT_SIZE_COOKIE, safeNext, type SignInIntent } from "@/lib/auth/flow";
import { CONSENT_VERSION, OPTIONAL_PURPOSES, hasRequiredConsent, type OptionalPurpose } from "@/lib/consent";
import { asksAudience } from "@/lib/onboarding/catalog";
import { contentProblem, contentRefused } from "@/lib/host/content";
import { isDraftComplete, parseHostDraft, parseResident } from "@/lib/onboarding/local";
import { getTokenVerifier } from "@/lib/adapters/phone-verify";
import { allow, claimToken, clientIp, countEvent, countEventLater } from "@/lib/auth/phone-guard";
import { completeWithToken, type PhoneKind } from "@/lib/auth/phone-token";
import { passkeySignInOffered, type PasskeyFailure } from "@/lib/auth/passkey";
import { isCredentialJSON, isChallengeId, setPasskeyHint } from "@/lib/auth/passkey-server";
import { clearGoogleHint } from "@/lib/auth/google-hint";
import { isTower } from "@/lib/society";
import { isLocalSupabase, supabaseConfig } from "@/lib/supabase/config";
import { createSupabaseServer } from "@/lib/supabase/server";
import { PAGE_COOKIE } from "@/lib/host/load";
import { SIGNED_OUT_COOKIE } from "@/lib/opened";
import { SCREENS_COOKIE, screensMark } from "@/lib/saved-screens";
import { TRIAL_OVER_COOKIE } from "@/lib/trials/kept";
import { trialRoad } from "@/lib/trials/road";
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
  await forgetScreensThere(); // somebody just signed in here: the copies of the person before go
  const step = await currentStep(account);
  if (step === "finish" && local) {
    const res = await completeSignIn(account, local);
    if (res.ok && res.to) return res.to;
  }
  return STEP_PATH[step];
}

const CODE = /^\d{6}$/;
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@]{2,}$/;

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
  if (res.ok) {
    await rememberIntent(input.as, input.next);
    await clearGoogleHint();
  }
  return res.ok ? { ok: true, to: await nextPath(input.local) } : { ok: false, reason: res.reason };
}

/** Same, for a Google / email account adding its mobile. */
export async function completeAddPhone(input: { idToken: string; phone: string; local?: LocalAnswers }): Promise<ActionResult> {
  if (!(await loadAccountFresh())) return { ok: false, reason: "unknown" };
  const res = await finishWithToken(input, "phone_change");
  return res.ok ? { ok: true, to: await nextPath(input.local) } : { ok: false, reason: res.reason };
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
  await clearGoogleHint();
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
  if (res.ok) await clearGoogleHint();
  return res.ok ? { ok: true, to: await nextPath(input.local) } : res;
}

// ---------- name ----------
/** The first name shows on public pages, so a flat or phone number isn't a name. */
const nameHasNumber = (name: string) => ["flat", "phone"].includes(contentProblem(null, name)?.kind ?? "");

/** One spelling of the name for every way in: tidy spaces, at most 40 letters each and 80 with the space (the column's limit), no flat or phone number. */
function tidyName(input: { first: string; last: string }): { name: string } | { problem: "name" | "number" } {
  const first = String(input.first ?? "").trim().replace(/\s+/g, " ");
  const last = String(input.last ?? "").trim().replace(/\s+/g, " ");
  if (!first || first.length > 40 || last.length > 40 || first.length + last.length > 79) return { problem: "name" };
  if (nameHasNumber(`${first} ${last}`)) return { problem: "number" };
  return { name: [first, last].filter(Boolean).join(" ") };
}

/** The name alone: someone who agreed before and has no name. A new person's name comes with the choices (saveSignUp). */
export async function saveName(input: { first: string; last: string; local?: LocalAnswers }): Promise<ActionResult | { ok: false; reason: "number" }> {
  const tidy = tidyName(input);
  if ("problem" in tidy) return { ok: false, reason: tidy.problem === "number" ? "number" : "invalid_input" };
  const account = await loadAccountFresh();
  if (!account) return { ok: true, to: "/signin" };
  const supabase = await createSupabaseServer();
  const { error } = await supabase.from("profile").update({ full_name: tidy.name }).eq("id", account.session.userId);
  if (error) return { ok: false, reason: "unknown" };
  return { ok: true, to: await nextPath(input.local) };
}

/** Profile → Edit name (after sign-up). Same rules as the sign-up step; stays on Profile. */
export async function updateName(input: { first: string; last: string }): Promise<{ ok: boolean; number?: boolean }> {
  const tidy = tidyName(input);
  if ("problem" in tidy) return { ok: false, number: tidy.problem === "number" };
  const account = await loadAccountFresh();
  if (!account) return { ok: false };
  const supabase = await createSupabaseServer();
  const { error } = await supabase.from("profile").update({ full_name: tidy.name }).eq("id", account.session.userId);
  if (error) return { ok: false };
  revalidatePath("/", "layout");
  return { ok: true };
}

// ---------- name + tower + consent: one screen (R3a) ----------
export type SignUpInput = {
  /** Asked only of someone who has no name yet. */
  name?: { first: string; last: string; tower: string | null };
  adult: boolean;
  terms: boolean;
  alerts: boolean;
  local?: LocalAnswers;
};

/**
 * "Agree and continue": the name (and the optional tower) with the three choices of the consent screen. The choices are
 * logged exactly as before: one row each for adult_declaration, terms_privacy and alerts, with the wording and the
 * language that stood on the screen. If the answer got lost and the person taps again, the choices aren't logged twice.
 */
export async function saveSignUp(input: SignUpInput): Promise<ActionResult | { ok: false; reason: "name" | "number" }> {
  // Adults only, and the Terms + Privacy Notice must be accepted: both are hard requirements.
  if (input.adult !== true || input.terms !== true) return { ok: false, reason: "invalid_input" };
  const tidy = input.name ? tidyName(input.name) : null;
  if (tidy && "problem" in tidy) return { ok: false, reason: tidy.problem };
  const account = await loadAccountFresh();
  if (!account) return { ok: true, to: "/signin" };
  if (!tidy && !account.fullName?.trim()) return { ok: false, reason: "name" };
  const uid = account.session.userId;
  const supabase = await createSupabaseServer();
  if (tidy) {
    const fields: Record<string, unknown> = { full_name: tidy.name };
    const code = input.name?.tower;
    if (typeof code === "string" && isTower(code)) {
      const { data } = await supabase.from("tower").select("id").eq("code", code).maybeSingle();
      if (data) fields.tower_id = data.id;
    }
    const { error } = await supabase.from("profile").update(fields).eq("id", uid);
    if (error) return { ok: false, reason: "unknown" };
  }
  const alerts = input.alerts === true;
  const already = hasRequiredConsent(account.consents) && account.consents.some((c) => c.purpose === "alerts" && c.granted === alerts);
  if (!already) {
    const locale = (await getLocale()) === "hi" ? "hi" : "en";
    const row = (purpose: string, granted: boolean) => ({ purpose, granted, text_version: CONSENT_VERSION, locale });
    const { error } = await supabase.from("consent").insert([row("adult_declaration", true), row("terms_privacy", true), row("alerts", alerts)]);
    if (error) return { ok: false, reason: "unknown" };
  }
  return { ok: true, to: await nextPath(input.local) };
}

/** The same button before the page's scripts have loaded: a plain form post. What the phone kept follows at /signin/finish. */
export async function postSignUp(form: FormData): Promise<void> {
  const text = (k: string) => String(form.get(k) ?? "");
  const res = await saveSignUp({
    name: form.has("first") ? { first: text("first"), last: text("last"), tower: text("tower") || null } : undefined,
    adult: form.get("adult") === "yes",
    terms: form.get("terms") === "yes",
    alerts: false, // the switch needs the scripts: untouched means off
  });
  redirect(res.ok ? (res.to ?? "/") : "/signin");
}

// ---------- S12b · "We've updated our terms" ----------
/**
 * I agree: logs adult_declaration + terms_privacy at the current wording (legal_accept, one transaction), then back to
 * where the person was going. Optional consents are untouched. A plain form post: the screen ships no JS of its own.
 */
export async function acceptUpdatedTerms(form: FormData): Promise<void> {
  const next = safeNext(form.get("next"));
  const account = await loadAccountFresh();
  if (!account) redirect("/signin");
  const locale = (await getLocale()) === "hi" ? "hi" : "en";
  const { error } = await (await createSupabaseServer()).rpc("legal_accept", { p_version: CONSENT_VERSION, p_locale: locale });
  if (error) redirect(`/signin/updated?failed=1&next=${encodeURIComponent(next)}`);
  revalidatePath("/", "layout");
  redirect(next);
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
  // R3a: nobody is asked for a language first any more. On a new phone where none was chosen, the account's own language
  // comes back (its screens and its messages), instead of turning a Hindi reader's account to English unasked.
  const chosen = !!(await cookies()).get(LOCALE_COOKIE);
  if (!chosen && account.profile.locale === "hi") await setLocale("hi");
  const locale = chosen ? ((await getLocale()) === "hi" ? "hi" : "en") : account.profile.locale;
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
        // S-AUDIT 2a: a word the page can't have: back to that step, which shows the word. A published page keeps its type.
        else if (contentRefused(error)) to = `/onboarding/host?s=${contentProblem(draft.type, row.category_other) ? 2 : 3}`;
        else if (error.hint === "type_fixed") to = "/host/pages";
        return;
      }
      await supabase.from("profile").update({ last_mode: "host" }).eq("id", uid);
      // S6c: the page just made becomes the one every host screen works on.
      (await cookies()).set(PAGE_COOKIE, draft.id, { ...(await cookieBase()), maxAge: YEAR });
      // R3a: someone who came to book a trial goes back to it. Their own draft is saved and waits in the host view.
      if (!trialRoad(intent.next)) to = "/host";
    });
  } else if (intent.as === "host" && intent.next === "/") {
    // A host with nowhere else to go starts her page. One arriving from a claim link goes back to it.
    to = "/onboarding/host";
  }
  await Promise.all([...writes, ...(draftSave ? [draftSave] : [])]);

  const store = await cookies();
  const base = await cookieBase();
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
 * R3a: on the way to a trial it goes back to the host's page, and the phone forgets the waiting request. Someone who has
 * agreed and only didn't want to add a mobile stays signed in.
 */
export async function cancelSignIn(form?: FormData): Promise<void> {
  const account = await loadAccountFresh();
  const road = trialRoad(form?.get("next")) ?? trialRoad((await readIntent()).next);
  if (road) await forgetTrialThere();
  if (account && road && account.fullName?.trim() && hasRequiredConsent(account.consents)) {
    (await cookies()).set(MOBILE_SKIP_COOKIE, "1", { ...(await cookieBase()), maxAge: YEAR });
  } else if (account) {
    const neverAgreed = account.consents.length === 0;
    await endSession();
    if (neverAgreed) {
      const { createSupabaseAdmin } = await import("@/lib/supabase/admin");
      await createSupabaseAdmin().auth.admin.deleteUser(account.session.userId);
    }
  }
  (await cookies()).delete(INTENT_COOKIE);
  redirect(road?.page ?? "/");
}

/** Tells this phone to delete a waiting trial request (src/lib/trials/kept.ts). Only the phone knows what is in it. */
async function forgetTrialThere() {
  (await cookies()).set(TRIAL_OVER_COOKIE, "1", { ...(await cookieBase()), httpOnly: false, maxAge: 60 * 60 * 24 });
}

/** Tells this phone to delete its saved copies of screens (src/lib/saved-screens.ts): they show whoever was signed in. */
async function forgetScreensThere() {
  (await cookies()).set(SCREENS_COOKIE, "1", screensMark((await cookieBase()).secure));
}

// ---------- session ----------
/** Ends the session, and tells this phone to forget for whom WhatsApp was opened today (src/lib/opened.ts), a waiting trial request, and its saved screens. */
async function endSession() {
  await forgetTrialThere();
  await forgetScreensThere();
  (await cookies()).set(SIGNED_OUT_COOKIE, "1", { ...(await cookieBase()), httpOnly: false, maxAge: 60 * 60 * 24 });
  await auth().signOut();
}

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
    await endSession();
  }
  redirect("/");
}
