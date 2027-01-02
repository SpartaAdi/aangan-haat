import { withWords } from "@/i18n/words";
import { notFound, redirect } from "next/navigation";
import { loadAbsent } from "@/lib/attendance/load";
import { dateInWindow, indiaToday } from "@/lib/attendance/rules";
import { accountOrGuest } from "@/lib/auth/guard";
import { createSupabaseServer } from "@/lib/supabase/server";
import { TellView } from "./TellView";

export const metadata = { title: "Tell absent parents" };
export const dynamic = "force-dynamic";

/**
 * WhatsApp backup for absentees (S6a). One chat per parent, with the message ready in the app's language — never a
 * group share, never a list of names, never the reason. The numbers are the host's own roster (host only).
 */
async function TellPage({ params }: { params: Promise<{ batch: string; date: string }> }) {
  const { batch, date } = await params;
  if (!(await accountOrGuest())) redirect("/signin?as=host&next=/host/attendance");
  if (!/^[0-9a-f-]{36}$/i.test(batch)) notFound();
  const today = indiaToday();
  if (!dateInWindow(date, today)) notFound();
  // S6c: any of this login's class pages; attendance_absent refuses a batch that isn't hers.
  const list = await loadAbsent(await createSupabaseServer(), batch, date);
  if (!list) notFound();
  return <TellView list={list} date={date} today={today} base={`/host/attendance/${batch}/${date}`} storeKey={`${batch}.${date}`} />;
}

export default withWords("app/host/attendance/[batch]/[date]/tell/page", TellPage);
