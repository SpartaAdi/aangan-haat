/**
 * R4a · Photos picked for a page that isn't saved yet, or that didn't get through. They wait on this phone only, already
 * made small and without their hidden details (prepare-photo.ts), and go one by one once the page is saved.
 * They leave the phone's store when they are sent, when the person removes them, at sign-out, and after 7 days at the
 * latest (Privacy › "On your phone"). `draft` is the page's id, which the phone made: photos can only go to that page.
 */
import { PHOTO_MAX } from "@/lib/host/rules";

export type KeptPhoto = { id: string; draft: string; hash: string; large: ArrayBuffer; small: ArrayBuffer; width: number; height: number; at: number };

const DB = "aangan-photos";
const STORE = "photos";
/** So a phone that keeps nothing never opens the store. Holds no more than "1". */
const FLAG = "aangan.keptPhotos.v1";
export const KEEP_MS = 7 * 24 * 60 * 60 * 1000;

/** Where the phone's store is switched off (private mode), photos wait in memory: for this visit. */
let memory: KeptPhoto[] | null = null;

const flag = (on: boolean) => {
  try {
    if (on) window.localStorage.setItem(FLAG, "1");
    else window.localStorage.removeItem(FLAG);
  } catch {
    /* nothing is stored where storage is off */
  }
};
export function mayHavePhotos(): boolean {
  try {
    return !!memory?.length || window.localStorage.getItem(FLAG) === "1";
  } catch {
    return !!memory?.length;
  }
}

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const r = window.indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: "id" });
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
    r.onblocked = () => reject(new Error("blocked"));
  });
}

/** One step on the store; done only when the phone has really written it. */
async function run<T>(mode: IDBTransactionMode, step: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const r = step(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(r.result);
      tx.onerror = tx.onabort = () => reject(tx.error ?? new Error("store"));
    });
  } finally {
    db.close();
  }
}

async function all(): Promise<KeptPhoto[]> {
  if (memory) return memory;
  if (!mayHavePhotos()) return [];
  try {
    return (await run("readonly", (s) => s.getAll() as IDBRequest<KeptPhoto[]>)).sort((a, b) => a.at - b.at);
  } catch {
    return [];
  }
}

export async function keptPhotos(draft: string): Promise<KeptPhoto[]> {
  return (await all()).filter((p) => p.draft === draft);
}

/** False: this page's six are full, or the same photo waits already. */
export async function keepPhoto(p: Omit<KeptPhoto, "id" | "at">): Promise<"kept" | "six" | "same"> {
  const now = await keptPhotos(p.draft);
  if (now.some((x) => x.hash === p.hash)) return "same";
  if (now.length >= PHOTO_MAX) return "six";
  const row: KeptPhoto = { ...p, id: crypto.randomUUID(), at: Math.max(Date.now(), (now.at(-1)?.at ?? 0) + 1) };
  try {
    if (memory) throw new Error("memory");
    await run("readwrite", (s) => s.put(row));
    flag(true);
  } catch {
    memory = [...(memory ?? (await all())), row];
  }
  return "kept";
}

export async function dropPhoto(id: string): Promise<void> {
  if (memory) {
    memory = memory.filter((p) => p.id !== id);
    return;
  }
  await run("readwrite", (s) => s.delete(id)).catch(() => undefined);
  if (!(await all()).length) flag(false);
}

/** Every photo, or those of one page. */
export async function dropPhotos(draft?: string): Promise<void> {
  if (!draft) {
    memory = null;
    if (mayHavePhotos()) await run("readwrite", (s) => s.clear()).catch(() => undefined);
    flag(false);
    return;
  }
  for (const p of await keptPhotos(draft)) await dropPhoto(p.id);
}

/** What the phone must forget by now: photos older than 7 days. */
export async function tidyPhotos(now = Date.now()): Promise<void> {
  if (!mayHavePhotos()) return;
  for (const p of await all()) if (now - p.at > KEEP_MS) await dropPhoto(p.id);
  if (!memory && !(await all()).length) flag(false);
}

/** For an <img>: the small copy. The caller lets it go again (URL.revokeObjectURL). */
export const thumb = (p: KeptPhoto) => URL.createObjectURL(new Blob([p.small], { type: "image/jpeg" }));
