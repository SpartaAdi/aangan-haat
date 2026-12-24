"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { accountOrGuest } from "@/lib/auth/guard";
import { pushFollowLater } from "@/lib/push/send";
import { createSupabaseServer } from "@/lib/supabase/server";
import { contentRefused } from "@/lib/host/content";

/**
 * S11a Part F · host actions for festive / weekly drops and "Tell followers". Every write goes through a SECURITY
 * DEFINER function that checks the page is hers (private.my_business). Forms post here and come back with ?e=<code>.
 * A follow alert is sent only after the database call returned, in `after()` (pushFollowLater), and the database
 * decides who gets it (followers with alerts on, ≤ 1 per kitchen per follower per day).
 */

const UUID = /^[0-9a-f-]{36}$/i;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const str = (f: FormData, k: string) => (typeof f.get(k) === "string" ? String(f.get(k)).trim() : "");

async function signedIn() {
  const account = await accountOrGuest();
  if (!account) redirect("/signin?as=host&next=/host");
  return { account, supabase: await createSupabaseServer() };
}

function back(path: string, e: string, extra: Record<string, string> = {}): never {
  redirect(`${path}?${new URLSearchParams({ ...extra, e }).toString()}`);
}

/** Save the running drop (name, order by date + time in India, drop ends date, items). Publishing is a second tap. */
export async function saveDrop(form: FormData): Promise<void> {
  const page = str(form, "page");
  if (!UUID.test(page)) redirect("/host");
  const name = str(form, "name");
  const date = str(form, "order_date");
  const time = str(form, "order_time") || "18:00";
  const ends = str(form, "ends_on");
  const items = form.getAll("item").map(String).filter((i) => UUID.test(i));
  const keep = { n: name.slice(0, 40), od: date, ot: time, e2: ends };
  if (!name || name.length > 40) back("/host/food/drop", "name", keep);
  if (!DAY.test(date) || !TIME.test(time) || !DAY.test(ends)) back("/host/food/drop", "dates", keep);
  if (ends < date) back("/host/food/drop", "order", keep);
  if (!items.length) back("/host/food/drop", "items", keep);
  const { supabase } = await signedIn();
  const { error } = await supabase.rpc("drop_save", {
    p_business: page,
    p_name: name,
    p_order_by: `${date}T${time}:00+05:30`,
    p_ends_on: ends,
    p_items: items,
  });
  if (error) back("/host/food/drop", contentRefused(error) ? "content" : error.code === "22023" ? "dates" : "save", keep);
  revalidatePath("/host/food/drop");
  revalidatePath("/host/food/menu");
  redirect("/host/food/drop?saved=1");
}

/** Publish: the items switch on, the page shows the drop, followers get one alert (within the once-a-day cap). */
export async function publishDrop(form: FormData): Promise<void> {
  const page = str(form, "page");
  if (!UUID.test(page)) redirect("/host");
  const { account, supabase } = await signedIn();
  const { data, error } = await supabase.rpc("drop_publish", { p_business: page });
  if (error || typeof data !== "string") back("/host/food/drop", error?.code === "55000" ? "notlive" : "save");
  pushFollowLater(account.session.userId, page, data);
  revalidatePath("/host/food/drop");
  revalidatePath("/host/food/menu");
  redirect("/host/food/drop?live=1");
}

/** End it now (the nightly job does the same after "drop ends"): its items switch off and go back to the menu. */
export async function endDrop(form: FormData): Promise<void> {
  const page = str(form, "page");
  if (!UUID.test(page)) redirect("/host");
  const { supabase } = await signedIn();
  await supabase.rpc("drop_end_now", { p_business: page });
  revalidatePath("/host/food/drop");
  revalidatePath("/host/food/menu");
  redirect("/host/food/drop?ended=1");
}

/** "Tell followers" after changing the menu: an explicit tap, never automatic on every edit (Q1). */
export async function tellFollowers(form: FormData): Promise<void> {
  const page = str(form, "page");
  const from = str(form, "from") === "drop" ? "/host/food/drop" : "/host/food/menu";
  if (!UUID.test(page)) redirect("/host");
  const { account, supabase } = await signedIn();
  // Checks the page is hers; the alert itself is decided again on the server (live page, followers, the day's cap).
  const { error } = await supabase.rpc("follow_count", { p_business: page });
  if (error) back(from, "save");
  pushFollowLater(account.session.userId, page, null);
  redirect(`${from}?told=1`);
}
