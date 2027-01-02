import type { ReactNode } from "react";
import { requireHostView } from "@/lib/auth/mode";

/** S9b: a host-only screen; in resident view (a stale link, Back after switching) it sends the person Home. */
export default async function HostOnlyLayout({ children }: { children: ReactNode }) {
  await requireHostView();
  return children;
}
