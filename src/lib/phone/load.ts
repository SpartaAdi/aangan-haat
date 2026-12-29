import type { PhoneSender, SenderOptions } from "./types";

/** Firebase (~33 KB gz) is downloaded only here: on the phone screens, once the number box is touched. */
export async function loadSender(o: SenderOptions): Promise<PhoneSender> {
  if (o.provider === "fake") return (await import(/* webpackChunkName: "phone" */ "./fake-client")).createFakeSender();
  return (await import(/* webpackChunkName: "phone" */ "./firebase-client")).createFirebaseSender(o);
}
