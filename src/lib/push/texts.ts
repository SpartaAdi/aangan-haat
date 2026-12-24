/**
 * S8 · What a phone alert says. Pure (unit-tested). Lock-screen text = a child's first name, a class name and a time,
 * or the first 120 characters of a host's message. Never a flat, surname, phone, reason or fee amount (the inputs
 * below simply don't carry them).
 */
import { timeRange } from "@/lib/host/timings";

export type AlertKind = "present" | "absent" | "late" | "absentToday" | "leave" | "message";

/** The payload the service worker shows. tag: repeats of the same thing replace each other instead of stacking. */
export type PushPayload = { title: string; body: string; tag: string; url: string };

/** S-AUDIT 2a · a report or a complaint came in: fixed words for an admin phone. No page, no person, no reason. */
export function adminAlert(t: { title: string; body: string }, id: string): PushPayload {
  return { title: t.title, body: t.body, tag: `admin-${id}`, url: "/admin" };
}

export type AlertTexts = {
  title: string;
  /** "{child} marked present · {class} · {time}" */
  present: string;
  /** "Update: {child} marked absent · {class}" */
  absent: string;
  /** "{child} · {kind} · {class}" */
  notice: string;
  kinds: { late: string; absent: string; leave: string };
  yourChild: string;
  aChild: string;
};

const MAX_BODY = 120;

function fill(tpl: string, v: Record<string, string>): string {
  return tpl.replace(/\{(\w+)\}/g, (_, k: string) => v[k] ?? "");
}

/** One line, at most 120 characters, cut on a word with "…". */
export function clip(text: string, max = MAX_BODY): string {
  const one = text.replace(/\s+/g, " ").trim();
  if (one.length <= max) return one;
  const cut = one.slice(0, max - 1);
  const space = cut.lastIndexOf(" ");
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).trimEnd()}…`;
}

/** "16:32" (India time) → "4:32 PM" */
export function istClock(at: string | Date): string {
  const d = typeof at === "string" ? new Date(at) : at;
  const ist = new Date(d.getTime() + 330 * 60_000);
  const hm = `${String(ist.getUTCHours()).padStart(2, "0")}:${String(ist.getUTCMinutes()).padStart(2, "0")}`;
  return timeRange(hm);
}

export function attendanceAlert(
  t: AlertTexts,
  a: { kind: "present" | "absent"; enrollment: string; date: string; child: string | null; className: string; markedAt: string },
): PushPayload {
  const child = a.child?.trim() || t.yourChild;
  const body =
    a.kind === "present"
      ? fill(t.present, { child, class: a.className, time: istClock(a.markedAt) })
      : fill(t.absent, { child, class: a.className });
  // Same tag for present and its update: "Update: … absent" replaces "… present" on the lock screen.
  return { title: t.title, body: clip(body), tag: `att-${a.enrollment}-${a.date}`, url: `/activities/${a.enrollment}` };
}

export function noticeAlert(
  t: AlertTexts,
  n: { notice: string; kind: "late" | "absent" | "leave"; child: string | null; className: string },
): PushPayload {
  const body = fill(t.notice, { child: n.child?.trim() || t.aChild, kind: t.kinds[n.kind], class: n.className });
  return { title: t.title, body: clip(body), tag: `notice-${n.notice}`, url: "/host/today" };
}

export function messageAlert(t: AlertTexts, m: { message: string; enrollment: string; body: string }): PushPayload {
  return { title: t.title, body: clip(m.body), tag: `msg-${m.message}`, url: `/activities/${m.enrollment}` };
}

/** S10 · trial alerts. Host: the class only (never a child's name). Parent: host's first name, class, day and time. Never a flat. */
export type TrialAlertTexts = {
  trialNewSelf: string;
  trialAccepted: string;
  trialDeclined: string;
  /** S13g1: the class day of an accepted trial changed. */
  trialOff: string;
  trialTime: string;
  trialBack: string;
  theHost: string;
};

export function trialAlert(
  t: AlertTexts & TrialAlertTexts,
  a: { trial: string; kind: "new" | "accepted" | "declined"; className: string; host: string | null; when: string },
): PushPayload {
  const host = a.host?.trim() || t.theHost;
  const body =
    a.kind === "new"
      ? fill(t.trialNewSelf, { class: a.className })
      : a.kind === "accepted"
        ? fill(t.trialAccepted, { host, class: a.className, when: a.when })
        : fill(t.trialDeclined, { host, class: a.className });
  return { title: t.title, body: clip(body), tag: `trial-${a.trial}`, url: a.kind === "new" ? "/host/trials" : "/activities" };
}

/**
 * S13g1 · to the person who asked: their trial's class is cancelled, at a new time, or back on. The class and the day
 * only: never a child's name, a flat or a number. Its own tag, so it rings even while "accepted" still shows.
 */
export function trialChangeAlert(t: AlertTexts & TrialAlertTexts, a: { trial: string; kind: "off" | "time" | "back"; className: string; when: string }): PushPayload {
  const words = a.kind === "off" ? t.trialOff : a.kind === "time" ? t.trialTime : t.trialBack;
  return { title: t.title, body: clip(fill(words, { class: a.className, when: a.when })), tag: `trialday-${a.trial}`, url: "/activities" };
}

/** S10c Part D: the test alert. Fixed words, no data about anyone (no name, class, flat or time). */
export function testAlert(t: { testTitle: string; testBody: string }): PushPayload {
  return { title: t.testTitle, body: t.testBody, tag: "aangan-test", url: "/profile/alerts" };
}

/** S11a Part F · a followed kitchen: a new drop ("Christmas menu · order by 22 Dec") or "Tell followers". No people. */
export type FollowAlertTexts = { followDrop: string; followMenu: string };

export function followAlert(t: FollowAlertTexts, f: { kitchen: string; code: string; drop: string | null; orderBy: string | null }): PushPayload {
  const body = f.drop && f.orderBy ? fill(t.followDrop, { kitchen: f.kitchen, drop: f.drop, date: f.orderBy }) : fill(t.followMenu, { kitchen: f.kitchen });
  return { title: f.kitchen.slice(0, 60), body: clip(body), tag: `follow-${f.code}`, url: `/p/${f.code}` };
}
