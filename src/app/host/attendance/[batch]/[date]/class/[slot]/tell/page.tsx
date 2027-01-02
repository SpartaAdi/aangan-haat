import { withWords } from "@/i18n/words";
import { notFound, redirect } from "next/navigation";
import { indiaToday } from "@/lib/attendance/rules";
import { loadSlotAbsent } from "@/lib/attendance/slots";
import { accountOrGuest } from "@/lib/auth/guard";
import { timeRange } from "@/lib/host/timings";
import { createSupabaseServer } from "@/lib/supabase/server";
import { TellView } from "../../../tell/TellView";

export const metadata = { title: "Tell absent parents" };
export const dynamic = "force-dynamic";

/** S13c: the absent list of a second class: only who was absent from that class, and the message says its time. */
async function SlotTellPage({ params }: { params: Promise<{ batch: string; date: string; slot: string }> }) {
  const { batch, date, slot } = await params;
  if (!(await accountOrGuest())) redirect("/signin?as=host&next=/host/attendance");
  if (!/^[0-9a-f-]{36}$/i.test(slot)) notFound();
  const list = await loadSlotAbsent(await createSupabaseServer(), slot);
  if (!list || list.batch.id !== batch || list.date !== date) notFound();
  return <TellView list={list} date={date} today={indiaToday()} base={`/host/attendance/${batch}/${date}/class/${slot}`} storeKey={slot} time={timeRange(list.start, list.end)} />;
}

export default withWords("app/host/attendance/[batch]/[date]/class/[slot]/tell/page", SlotTellPage);
