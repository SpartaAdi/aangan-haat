import { withWords } from "@/i18n/words";
import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { BackLink } from "@/components/aangan/BackLink";
import { TopBar } from "@/components/aangan/TopBar";
import { accountOrGuest } from "@/lib/auth/guard";
import { eventPages } from "@/lib/events/load";
import { EventForm } from "../EventForm";

export const metadata = { title: "Add an event" };
export const dynamic = "force-dynamic";

/** S13d1 · add an event to one live page (?p=). */
async function NewEventPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const q = await searchParams;
  if (!(await accountOrGuest())) redirect("/signin?as=host&next=/host/events");
  const page = (await eventPages()).find((p) => p.id === q.p && p.status === "live");
  if (!page) redirect("/host/events");
  const [t, tc] = await Promise.all([getTranslations("events"), getTranslations("common")]);
  return (
    <>
      <TopBar main title={t("addTitle")} start={<BackLink href="/host/events" label={tc("back")} />} />
      <main className="step-enter mx-auto max-w-lg space-y-4 px-4 pt-2 pb-12">
        <header>
          <p className="break-words text-body text-ink-2">{page.name}</p>
        </header>
        <EventForm page={page} q={q} />
      </main>
    </>
  );
}

export default withWords("app/host/events/new/page", NewEventPage);
