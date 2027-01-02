import { withWords } from "@/i18n/words";
import type { Metadata } from "next";
import en from "@messages/en.json";
import hi from "@messages/hi.json";
import { OfflineContent } from "./OfflineContent";

export const metadata: Metadata = { title: "Offline" };
// Precached by the service worker at install time, so it must not depend on the request.
export const dynamic = "force-static";

function OfflinePage() {
  // S9d: only the three offline lines, in both languages, go to the phone (not both whole dictionaries in its JS).
  return <OfflineContent words={{ en: en.offline, hi: hi.offline }} />;
}

export default withWords("app/~offline/page", OfflinePage);
