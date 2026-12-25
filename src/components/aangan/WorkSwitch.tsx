import { getTranslations } from "next-intl/server";
import { loadMyPagesOnce } from "@/lib/host/load";
import { sideDoors, workLists, workTab } from "@/lib/host/work";
import { DoorSwitch } from "./DoorSwitch";

/** The second tab's own word ("People" for two kinds of page): the title of each of its lists. */
export async function workTitle(): Promise<string> {
  const t = await getTranslations("hostNav");
  return t(workTab(await loadMyPagesOnce())?.word ?? "students");
}

/**
 * R2a · on top of each list of the second tab, for a host with more than one: Students | Orders | Jobs. Two pages with
 * the same word carry their names. `at`: the page whose list this is; null = her students.
 */
export async function WorkSwitch({ at }: { at: string | null }) {
  const lists = workLists(await loadMyPagesOnce());
  if (lists.length < 2) return null;
  const t = await getTranslations("hostNav");
  return (
    <DoorSwitch
      label={t("workLabel")}
      doors={lists.map((l) => ({
        href: l.href,
        label: l.name && lists.filter((x) => x.word === l.word).length > 1 ? l.name : t(l.word),
        on: l.page === at,
        testId: `work-${l.word}`,
      }))}
    />
  );
}

/** The same buttons on top of Message, for a host with more than one page to write for. `at`: the page shown. */
export async function MessageSwitch({ at }: { at: string }) {
  const doors = sideDoors(await loadMyPagesOnce());
  if (doors.length < 2) return null;
  const t = await getTranslations("sideDoor");
  return (
    <DoorSwitch
      label={t("message")}
      doors={doors.map((d) => ({
        href: d.href,
        label: doors.filter((x) => x.word === d.word).length > 1 ? d.name : t(d.word),
        on: d.page === at,
        testId: `door-${d.word}`,
      }))}
    />
  );
}
