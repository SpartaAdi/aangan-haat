/**
 * R3b · The installed app keeps a copy of the last screens for a weak signal (src/app/sw.ts, up to a day). Home and My
 * classes show a child's day, so those copies belong to one person: they go at sign-out, when a sign-in runs out, and when
 * anybody signs in, so the next person on a shared phone never opens them, not even with no network. The server sets the
 * mark (no script has to run on that screen); the next screen deletes the copies and then the mark (src/lib/visit.ts).
 */
export const SCREENS_COOKIE = "aangan_screens";
/** The mark as the server writes it. Readable by the page, holds nothing about anyone. */
export const screensMark = (secure: boolean) => ({ path: "/", sameSite: "lax" as const, secure, httpOnly: false, maxAge: 60 * 60 * 24 * 7 });

/** The app's own files stay: scripts, styles, fonts, pictures of the app. Every other copy goes, also one we don't know yet. */
const APP_FILES = /precache|^aangan-old-files$|^google-fonts|^static-(font|image|js|style)|^next-(static|image)/;

export async function tidyScreens(): Promise<void> {
  if (!document.cookie.split("; ").includes(`${SCREENS_COOKIE}=1`)) return;
  if (typeof caches !== "undefined") {
    const names = (await caches.keys()).filter((n) => !APP_FILES.test(n));
    await Promise.all(names.map((n) => caches.delete(n)));
  }
  document.cookie = `${SCREENS_COOKIE}=; path=/; max-age=0; samesite=lax`; // only now: a phone that closed meanwhile tries again
}
