import type { ReactNode } from "react";
import { ResidentNav } from "@/components/aangan/ResidentNav";

/** Home, Saved, My activities, Profile share the bottom nav, which stays put between taps. */
export default function ResidentLayout({ children }: { children: ReactNode }) {
  return (
    <>
      {children}
      <ResidentNav />
    </>
  );
}
