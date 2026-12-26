import { CHILD_BANDS, childNameOk } from "./rules";

/**
 * R3a · the trial that remembers. Someone who can't send yet (not signed in, no mobile) taps "Request trial": the class,
 * the day, the child's first name and the age group wait here, on this phone only (Privacy › "On your phone"). Nothing of
 * it goes to us before the parent has an account and has agreed; `localAnswers()` (src/lib/onboarding/local.ts) must
 * never carry it.
 *
 * Gone: as soon as it is sent, on Cancel, at sign-out, after one day, and when somebody signs in on this phone who
 * didn't come from this trial.
 */
export type Kept = {
  /** When "Request trial" was tapped: one day later it is gone. */
  at: number;
  /** When "Agree and send request" was tapped: the half hour (SEND_MS) starts again, the day doesn't. */
  go?: number;
  /** The host's page: its code, address, name, and the host's first name. */
  code: string;
  to: string;
  page: string;
  host: string | null;
  batch: string;
  batchName: string;
  date: string;
  start: string;
  end: string;
  /** null = the class is for adults, the trial is for the person. */
  child: { name: string; band: string } | null;
  /** In which language the consent sentence stood there when it was ticked. */
  tick: "en" | "hi" | null;
  /** Where the page was opened from: one fixed word (src/lib/trials/from.ts). */
  from: string;
  /** Whose it is, from the first screen after signing in: a key of the account, not its id. */
  who?: string;
};

const KEY = "aangan.trial.v1";
const EVENT = "aangan-trial";
/** Set by the server on Cancel and at sign-out, so this phone forgets even if no script ran on that screen. */
export const TRIAL_OVER_COOKIE = "aangan_trial_over";
/** For so long the request goes out by itself once the person has signed in (Aditya, 26 Dec 2026). */
export const SEND_MS = 30 * 60_000;
const DAY = 86_400_000;

/** Where storage is switched off it holds while the app is open, no longer. */
let memory = "";

const over = () => document.cookie.split("; ").includes(`${TRIAL_OVER_COOKIE}=1`);

function store(text: string) {
  memory = "";
  try {
    if (text) window.localStorage.setItem(KEY, text);
    else window.localStorage.removeItem(KEY);
  } catch {
    memory = text;
  }
  window.dispatchEvent(new Event(EVENT));
}

function raw(): string {
  try {
    return window.localStorage.getItem(KEY) ?? memory;
  } catch {
    return memory;
  }
}

const text = (v: unknown, max: number): v is string => typeof v === "string" && v.length <= max;

/** What is on the phone can be old or broken: only a whole request counts. */
function parse(from: string): Kept | null {
  try {
    const v = JSON.parse(from) as Kept;
    const ok =
      typeof v.at === "number" &&
      /^[A-Za-z0-9]{4,16}$/.test(v.code) &&
      v.to.startsWith(`/p/${v.code}`) &&
      text(v.page, 80) &&
      (v.host === null || text(v.host, 80)) &&
      text(v.batch, 40) &&
      text(v.batchName, 80) &&
      /^\d{4}-\d{2}-\d{2}$/.test(v.date) &&
      text(v.start, 5) &&
      text(v.end, 5) &&
      text(v.from, 10) &&
      (v.child === null || (childNameOk(v.child.name) && (CHILD_BANDS as string[]).includes(v.child.band)));
    return ok ? v : null;
  } catch {
    return null;
  }
}

export const forgetTrial = (): void => {
  if (raw()) store("");
};

/** The waiting request, or null: over a day old, cancelled, or broken. Reads only, so a screen may ask while it draws. */
export function peekTrial(now = Date.now()): Kept | null {
  const have = raw();
  const k = have ? parse(have) : null;
  return k && !over() && now >= k.at && now - k.at < DAY ? k : null;
}

/** The same, and what no longer counts is deleted. */
export function keptTrial(): Kept | null {
  const k = peekTrial();
  if (!k) forgetTrial();
  return k;
}

/** On every screen (src/lib/visit.ts), so nothing stays because nobody came back to the page. */
export function tidyTrial(): void {
  keptTrial();
  if (over()) document.cookie = `${TRIAL_OVER_COOKIE}=; path=/; max-age=0; samesite=lax`;
}

export function keepTrial(k: Kept): void {
  tidyTrial();
  store(JSON.stringify(k));
}

/** Ticked, and not longer ago than half an hour: it goes out as soon as the person is signed in. */
export const goesByItself = (k: Kept | null, now = Date.now()): k is Kept => !!k && now - Math.max(k.at, k.go ?? 0) < SEND_MS && (k.child === null || k.tick !== null);

/** "Agree and send request" is an answer of its own: the half hour starts again. */
export function sendNow(): void {
  const k = keptTrial();
  if (k) store(JSON.stringify({ ...k, go: Date.now() }));
}

/**
 * On the host's page. A visitor finds what they typed. Someone signed in finds it when it is theirs, or when they come
 * from this trial's own sign-in (`arrived`): from then on it is tied to them. For anybody else it is deleted.
 */
export function takeTrial(code: string, who: string | null, arrived: boolean): Kept | null {
  const k = keptTrial();
  if (!k) return null;
  // Straight from another host's trial, or from a sign-in that had nothing to do with one: not this person's.
  const theirs = who === null ? k.who === undefined : k.who === who || (k.who === undefined && arrived && k.code === code);
  if (!theirs) {
    forgetTrial();
    return null;
  }
  if (who && k.who !== who) store(JSON.stringify({ ...k, who }));
  return k.code === code ? k : null;
}

/** On the screens between the code and "Agree": the request is now this account's, even if the person stops here. */
export function bindTrial(code: string, who: string): void {
  const k = keptTrial();
  if (k?.code === code && k.who === undefined) store(JSON.stringify({ ...k, who }));
}

/** For useSyncExternalStore: the stored text, when it changes, and time passing. */
export const keptText = raw;
export function onKept(cb: () => void): () => void {
  window.addEventListener("storage", cb);
  window.addEventListener(EVENT, cb);
  const every = window.setInterval(cb, 20_000);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(EVENT, cb);
    window.clearInterval(every);
  };
}
