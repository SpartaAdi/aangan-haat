import { TOAST_HOST_EVENT } from "./toast-event";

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
  /** S10e: a fixed id, so the toast can be closed with dismissToast(). */
  id?: string;
};

let hostReady: Promise<void> | null = null;

/** Fails after 3 s without a host (no network, or a test page without one); the next message asks again. */
const ensureHost = () =>
  (hostReady ??= new Promise<void>((resolve, reject) => {
    addEventListener(`${TOAST_HOST_EVENT}:ready`, () => requestAnimationFrame(() => resolve()), { once: true });
    dispatchEvent(new Event(TOAST_HOST_EVENT));
    setTimeout(reject, 3000);
  }));

let coming = 0;
/** Messages asked for that don't stand on the screen yet: the first one waits for Sonner's code. */
export const messagesComing = () => coming;

export async function notify(message: string, options: ToastOptions = {}): Promise<void> {
  coming++;
  try {
    const [{ toast }] = await Promise.all([import("sonner"), ensureHost()]);
    // Toasts with an action (Undo) also get a ✕ to close them (Aditya, 11 Dec); plain ones just time out.
    toast(message, { ...options, closeButton: Boolean(options.action) });
  } catch {
    // No network before the toast's code ever came: the bare sentence (globals.css). For a while nothing showed here,
    // and "Couldn't save" is most often said without a network (R5a).
    hostReady = null;
    const line = document.createElement("output");
    document.body.append(line);
    line.textContent = message; // after it stands on the page: then it is read out
    setTimeout(() => line.remove(), 5000);
  }
  coming--;
}

/** S10e: close a toast shown with an id (e.g. "Taking longer than usual" once the answer arrives). */
export async function dismissToast(id: string): Promise<void> {
  try {
    const { toast } = await import("sonner");
    toast.dismiss(id);
  } catch {
    // Nothing to close.
  }
}
