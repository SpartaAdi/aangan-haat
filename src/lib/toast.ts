/**
 * Toast helper that loads Sonner on demand (keeps it out of every route's first-load JS).
 * Undo toasts: notify(text, { action: { label, onClick }, duration: 5000 }).
 */
type ToastOptions = {
  duration?: number;
  action?: { label: string; onClick: () => void };
};

export async function notify(message: string, options: ToastOptions = {}): Promise<void> {
  const { toast } = await import("sonner");
  toast(message, options);
}
