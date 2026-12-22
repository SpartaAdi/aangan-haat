"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { setLocale } from "@/i18n/actions";
import { loadAccountFresh } from "@/lib/auth/account";
import { ONBOARDED_COOKIE, TEXT_SIZE_COOKIE, safeReturn } from "@/lib/auth/flow";
import { isTower } from "@/lib/society";
import { createSupabaseServer } from "@/lib/supabase/server";

const YEAR = 60 * 60 * 24 * 365;

async function base() {
  const h = await headers();
  const secure = h.get("x-forwarded-proto") === "https" || (h.get("origin") ?? "").startsWith("https://");
  return { path: "/", sameSite: "lax" as const, secure, maxAge: YEAR };
}

/** Very first open: save the language, then go where they were heading (a shared link) or to Welcome. */
export async function chooseLanguage(locale: string, next: string | null): Promise<void> {
  await setLocale(locale);
  const account = await loadAccountFresh().catch(() => null);
  if (account) {
    const supabase = await createSupabaseServer();
    await supabase.from("profile").update({ locale: locale === "hi" ? "hi" : "en" }).eq("id", account.session.userId);
  }
  redirect(next ? safeReturn(next) : "/welcome");
}

/** "Skip" on any onboarding screen → Home as a guest. */
export async function skipOnboarding(): Promise<void> {
  (await cookies()).set(ONBOARDED_COOKIE, "1", { ...(await base()), httpOnly: true });
  redirect("/");
}

/** Resident journey finished (no sign-in needed). */
export async function finishResidentJourney(): Promise<void> {
  (await cookies()).set(ONBOARDED_COOKIE, "1", { ...(await base()), httpOnly: true });
  redirect("/?from=onboarding");
}

/** Bigger text: cookie (so the first paint is already right) + profile when signed in. */
export async function setTextSize(size: "normal" | "large"): Promise<void> {
  const value = size === "large" ? "large" : "normal";
  (await cookies()).set(TEXT_SIZE_COOKIE, value, { ...(await base()), httpOnly: false });
  const account = await loadAccountFresh().catch(() => null);
  if (account) {
    const supabase = await createSupabaseServer();
    await supabase.from("profile").update({ text_size: value }).eq("id", account.session.userId);
  }
}

/** Profile → Switch to host / resident view. The database refuses host view without a host page. */
export async function switchMode(mode: "resident" | "host"): Promise<void> {
  const account = await loadAccountFresh();
  if (!account) redirect("/signin");
  const supabase = await createSupabaseServer();
  const { error } = await supabase.from("profile").update({ last_mode: mode }).eq("id", account.session.userId);
  // S9b: the bottom bar is drawn by a shared layout, which a redirect alone doesn't redraw (layouts stay put between
  // pages). Revalidating from the root layout drops every cached screen, here and in the phone's router cache, so the
  // next screen, its bar, and Back all come fresh in the new mode.
  revalidatePath("/", "layout");
  if (mode === "host" && !error) {
    const { hasToday, loadMyPage } = await import("@/lib/host/load");
    const page = await loadMyPage(supabase).catch(() => null);
    redirect(page && hasToday(page) ? "/host/today" : "/host");
  }
  redirect("/");
}

export async function saveTower(code: string | null): Promise<{ ok: boolean }> {
  const account = await loadAccountFresh();
  if (!account) return { ok: false };
  const supabase = await createSupabaseServer();
  let towerId: number | null = null;
  if (code) {
    if (!isTower(code)) return { ok: false };
    const { data } = await supabase.from("tower").select("id").eq("code", code).maybeSingle();
    towerId = (data?.id as number | undefined) ?? null;
  }
  const { error } = await supabase.from("profile").update({ tower_id: towerId }).eq("id", account.session.userId);
  return { ok: !error };
}

export async function showWelcomeAgain(): Promise<void> {
  (await cookies()).delete(ONBOARDED_COOKIE);
  redirect("/welcome");
}
