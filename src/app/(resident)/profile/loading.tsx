import { PageSkeleton } from "@/components/aangan/PageSkeleton";

/** S9b: shaped like this screen, so a tap paints at once and nothing jumps when it arrives. */
export default function Loading() {
  return <PageSkeleton shape="profile" />;
}
