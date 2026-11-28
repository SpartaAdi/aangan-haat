import type { PhoneSender, SenderOptions } from "./types";

/** Firebase (~heavy) is downloaded only here, only on the phone screens, never on first paint. */
export async function loadSender(o: SenderOptions): Promise<PhoneSender> {
  if (o.provider === "fake") return (await import("./fake-client")).createFakeSender();
  return (await import("./firebase-client")).createFirebaseSender(o);
}
