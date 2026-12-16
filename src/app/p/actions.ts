"use server";

import { getTranslations } from "next-intl/server";
import { whatsappMessaging } from "@/lib/adapters/messaging";
import { loadAccountFresh } from "@/lib/auth/account";
import { loadPublicPage } from "@/lib/host/public";
import { isOpenSource, isPageCode } from "@/lib/host/rules";
import { createSupabaseServer } from "@/lib/supabase/server";

export type ContactResult = { ok: true; href: string } | { ok: false; problem: "signed_out" | "busy" | "unavailable" };

/**
 * "WhatsApp <name>": the host's number is fetched only now, only for a signed-in account
 * (public.page_contact: live pages only, 40 a day per account, counted), and never put in the page.
 */
export async function pageContactLink(code: string): Promise<ContactResult> {
  if (!isPageCode(code)) return { ok: false, problem: "unavailable" };
  const account = await loadAccountFresh().catch(() => null);
  if (!account) return { ok: false, problem: "signed_out" };
  try {
    const supabase = await createSupabaseServer();
    const { data, error } = await supabase.rpc("page_contact", { p_code: code });
    if (error || typeof data !== "string") return { ok: false, problem: error?.code === "54000" ? "busy" : "unavailable" };
    const [page, t] = await Promise.all([loadPublicPage(code), getTranslations("pub")]);
    const name = page.state === "live" ? (page.host_first_name ?? "") : "";
    const title = page.state === "live" ? page.name : "";
    return { ok: true, href: whatsappMessaging.whatsappLink(t("prefill", { name, page: title }), data) };
  } catch {
    return { ok: false, problem: "unavailable" };
  }
}

/**
 * Poster scan / shared-link open (S4b). Fire-and-forget from the page: the database keeps one number
 * per page per day per source — nothing about the visitor. Never fails loudly.
 */
export async function countPageOpen(code: string, source: string): Promise<void> {
  if (!isPageCode(code) || !isOpenSource(source)) return;
  try {
    const supabase = await createSupabaseServer();
    await supabase.rpc("page_open", { p_code: code, p_source: source });
  } catch {
    // Counting must never get in the way of seeing the page.
  }
}

/**
 * S11a · "Order on WhatsApp": the same signed-in, counted number lookup as "WhatsApp <name>" (page_contact), with the
 * order text the resident built on the phone. The text is only passed through into the link, never stored.
 */
export async function foodOrderLink(code: string, text: string): Promise<ContactResult> {
  if (!isPageCode(code) || typeof text !== "string" || !text.trim() || text.length > 2000) return { ok: false, problem: "unavailable" };
  const account = await loadAccountFresh().catch(() => null);
  if (!account) return { ok: false, problem: "signed_out" };
  try {
    const supabase = await createSupabaseServer();
    const { data, error } = await supabase.rpc("page_contact", { p_code: code });
    if (error || typeof data !== "string") return { ok: false, problem: error?.code === "54000" ? "busy" : "unavailable" };
    return { ok: true, href: whatsappMessaging.whatsappLink(text, data) };
  } catch {
    return { ok: false, problem: "unavailable" };
  }
}
