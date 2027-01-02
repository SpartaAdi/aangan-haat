import { withWords } from "@/i18n/words";
import type { ReactNode } from "react";
import { requireHostView } from "@/lib/auth/mode";

/** S9b: a host-only screen; in resident view (a stale link, Back after switching) it sends the person Home. */
async function HostOnlyLayout({ children }: { children: ReactNode }) {
  await requireHostView();
  return children;
}

export default withWords("app/host/attendance/layout", HostOnlyLayout);
