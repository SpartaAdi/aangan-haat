/**
 * S13b · Levels and badges (pure). Who may record or see anything is decided in the database
 * (20270104100000_s13b_levels.sql); this file only reads its answers and words the lists.
 */
import { nameOk } from "@/lib/roster/phone";

/** The sentence a parent ticks (messages › myProgress.box). Change the words → a new version, here and in progress_agree(). */
export const PROGRESS_CONSENT_VERSION = "child-3";
/** An adult student's own yes (messages › myProgress.self). Never child-3. */
export const PROGRESS_SELF_VERSION = "progress-self-1";

export const BADGES = ["stage", "competition", "project"] as const;
export type Badge = (typeof BADGES)[number];
export const isBadge = (v: unknown): v is Badge => (BADGES as readonly unknown[]).includes(v);

export const MAX_LEVELS = 10;
export const MAX_NAME = 30;
export const MAX_MEANING = 100;

export type Level = { id: string; name: string; meaning: string | null; reached: boolean };
/** ok = the parent said yes · waiting = linked, no yes (never says which kind) · invite = not linked · own = the host's own child. */
export type StudentLink = "ok" | "waiting" | "invite" | "own";
export type LevelStudent = { id: string; student: string; child: string | null; parent: string | null; phone: string | null; adult: boolean; link: StudentLink; level: string | null; badges: Badge[] };
export type HostLevels = { levels: Level[]; students: LevelStudent[]; others: { id: string; class: string; levels: { name: string; meaning: string | null }[] }[] };

/** What a tap replaced; sent back as it came for Undo. */
export type Was = { levels: { id: string; on: string }[]; badges: { id: string; on: string }[] };

export type MyProgress = { child: string | null; adult: boolean; class: string; page: string; host: string | null; live: boolean } & (
  | { state: "ask" | "held" }
  | { state: "on"; levels: { name: string; meaning: string | null; on: string }[]; badges: { badge: Badge; on: string }[]; attended: { n: number; on: string }[] }
);
export type ProgressRowData = { child: string | null; adult: boolean };

/** A level list being edited. `id` = already saved; `reached` = a student has it: reword only. */
export type Draft = { key: string; id?: string; name: string; meaning: string; reached?: boolean };

export const TEMPLATES = ["dance", "music", "art", "chess", "yoga", "tuition", "plain"] as const;
export type Template = (typeof TEMPLATES)[number];
const BY_CATEGORY: Record<string, Template> = { dance: "dance", music: "music", art_craft: "art", chess: "chess", yoga_fitness: "yoga", tuition: "tuition" };
/** The ready-made lists a class is offered: its own category's, then the plain one. */
export function templatesFor(category: string): Template[] {
  const own = BY_CATEGORY[category];
  return own ? [own, "plain"] : ["plain"];
}

/** Levels students have reached keep their order, so a child's level can't change by itself. */
export const canMoveUp = (list: Draft[], i: number) => i > 0 && !(list[i]?.reached && list[i - 1]?.reached);

export const LEVEL_PROBLEMS = ["many", "name", "meaning", "twice", "reached", "order", "changed", "empty", "failed"] as const;
export type LevelProblem = (typeof LEVEL_PROBLEMS)[number];

/** What can be said before asking the database (which checks again). No phone or flat number in a name or its meaning. */
export function listProblem(list: Pick<Draft, "name" | "meaning">[]): LevelProblem | null {
  if (list.length === 0) return "empty";
  if (list.length > MAX_LEVELS) return "many";
  const names = list.map((l) => l.name.trim().toLowerCase());
  if (list.some((l) => !nameOk(l.name, MAX_NAME))) return "name";
  if (list.some((l) => l.meaning.trim() && !nameOk(l.meaning, MAX_MEANING))) return "meaning";
  return new Set(names).size < names.length ? "twice" : null;
}

/** The highest of the levels in `was` (null = none), and its badges: what the screen shows after Undo. */
export function before(was: Was, levels: Level[]): { level: string | null; badges: Badge[] } {
  const had = new Set(was.levels.map((l) => l.id));
  return { level: levels.filter((l) => had.has(l.id)).at(-1)?.id ?? null, badges: was.badges.map((b) => b.id).filter(isBadge) };
}

export const progressPath = (enrollment: string) => `/activities/progress/${enrollment}`;
export const levelsPath = (batch: string) => `/host/batches/${batch}/levels`;
