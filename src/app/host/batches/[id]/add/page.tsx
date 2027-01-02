import { withWords } from "@/i18n/words";
import { getTranslations } from "next-intl/server";
import { notFound, redirect } from "next/navigation";
import { TopBar } from "@/components/aangan/TopBar";
import { accountOrGuest } from "@/lib/auth/guard";
import { indiaToday } from "@/lib/attendance/rules";
import { loadPageOfBatch } from "@/lib/host/load";
import { loadBatch, loadKnownStudents } from "@/lib/roster/load";
import { createSupabaseServer } from "@/lib/supabase/server";
import { BackToBatches } from "../../BackToBatches";
import { AddStudents } from "./AddStudents";

export const metadata = { title: "Add students" };
export const dynamic = "force-dynamic";

/** Add students to one batch — a full screen, not a sheet, so the iPhone keyboard behaves (Aditya, 4 Dec). */
async function AddStudentsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const account = await accountOrGuest();
  if (!account) redirect(`/signin?as=host&next=/host/batches/${encodeURIComponent(id)}/add`);
  const supabase = await createSupabaseServer();
  const page = await loadPageOfBatch(supabase, id);
  if (!page) redirect("/host");
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const batch = await loadBatch(supabase, page.id, id);
  if (!batch || !batch.active) notFound();
  const [t, known] = await Promise.all([getTranslations("roster"), loadKnownStudents(supabase, page.id)]);
  return (
    <>
      <TopBar title={t("sheetTitle")} start={<BackToBatches href={`/host/batches/${batch.id}`} />} />
      <main className="step-fade mx-auto max-w-lg px-4 pt-2">
        <p className="mb-3 break-words text-body font-semibold text-ink-2">{batch.name}</p>
        <AddStudents
          batch={{ id: batch.id, name: batch.name, capacity: batch.capacity, live: batch.live, fee: batch.fee_amount, age_band: batch.age_band, days: batch.days }}
          today={indiaToday()}
          known={known.map((k) => ({ studentId: k.studentId, phone: k.phone, parentName: k.parentName, childName: k.childName, inThisBatch: k.batchIds.includes(batch.id) }))}
        />
      </main>
    </>
  );
}

export default withWords("app/host/batches/[id]/add/page", AddStudentsPage);
