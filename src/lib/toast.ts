/**
 * Toast helper that loads Sonner only when the first toast is shown (keeps it out of every page).
 * Undo toasts: notify(text, { action: { label, onClick }, duration: 5000 }) — these also show a ✕ to close.
 */
type ToastOptions = {
  duration?: number;
  action?: { label: string; onClick: () => void };
  /** Default top-centre. "bottom-center" only on Mark attendance (Aditya, 10 Dec): it sits just above the screen's
   *  button bar, whose height the screen puts in the CSS variable --toast-above (never covering the buttons). */
  position?: "bottom-center";
};

export const TOAST_HOST_EVENT = "aangan-toast-host";
let hostReady: Promise<void> | null = null;

function ensureHost(): Promise<void> {
  if (!hostReady) {
    hostReady = new Promise<void>((resolve) => {
      window.addEventListener(`${TOAST_HOST_EVENT}:ready`, () => resolve(), { once: true });
      window.dispatchEvent(new Event(TOAST_HOST_EVENT));
      // If no host is mounted (e.g. a test page), don't wait forever.
      window.setTimeout(resolve, 3000);
    }).then(() => new Promise<void>((r) => requestAnimationFrame(() => r())));
  }
  return hostReady;
}

/** S9d: download the toast code (Sonner + the host) without showing anything, so the first Undo bar doesn't wait. */
export const preloadToasts = () => Promise.all([import("sonner"), import("@/components/aangan/Toaster")]);

export async function notify(message: string, options: ToastOptions = {}): Promise<void> {
  try {
    const [{ toast }] = await Promise.all([import("sonner"), ensureHost()]);
    // Toasts with an action (Undo) also get a ✕ to close them (Aditya, 11 Dec); plain ones just time out.
    toast(message, { ...options, closeButton: Boolean(options.action) });
  } catch {
    // Offline before the toast code ever loaded: the screen itself still shows what happened (e.g. "Not saved · Retry").
  }
}
