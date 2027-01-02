import { withWords } from "@/i18n/words";
import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { BackLink } from "@/components/aangan/BackLink";
import { TopBar } from "@/components/aangan/TopBar";
import { accountOrGuest } from "@/lib/auth/guard";
import { eventPages, loadHostEvent } from "@/lib/events/load";
import { isUuid } from "@/lib/waitlist/rules";
import { EventForm } from "../../EventForm";

export const metadata = { title: "Change event" };
export const dynamic = "force-dynamic";

/** S13d1 · change an event that is still on (and whose page is live). */
async function EditEventPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const [{ id }, q] = await Promise.all([params, searchParams]);
  if (!(await accountOrGuest())) redirect("/signin?as=host&next=/host/events");
  const [event, pages] = await Promise.all([isUuid(id) ? loadHostEvent(id) : null, eventPages()]);
  const page = event && pages.find((p) => p.id === event.page_id);
  if (!event || !page) redirect("/host/events");
  if (event.status !== "on" || event.over || !event.live) redirect(`/host/events/${id}`);
  const [t, tc] = await Promise.all([getTranslations("events"), getTranslations("common")]);
  return (
    <>
      <TopBar main title={t("editTitle")} start={<BackLink href={`/host/events/${id}`} label={tc("back")} />} />
      <main className="step-enter mx-auto max-w-lg space-y-4 px-4 pt-2 pb-12">
        <EventForm page={page} event={event} q={q} />
      </main>
    </>
  );
}

export default withWords("app/host/events/[id]/edit/page", EditEventPage);
