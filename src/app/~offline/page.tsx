import type { Metadata } from "next";
import { OfflineContent } from "./OfflineContent";

export const metadata: Metadata = { title: "Offline" };
// Precached by the service worker at install time, so it must not depend on the request.
export const dynamic = "force-static";

export default function OfflinePage() {
  return <OfflineContent />;
}
