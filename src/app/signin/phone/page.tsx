import { redirect } from "next/navigation";
import { safeNext } from "@/lib/auth/flow";

/** R3a: the mobile box stands on the sign-in screen itself. This old address opens it, with what it carried. */
export default async function PhoneSignIn({ searchParams }: { searchParams: Promise<{ as?: string; next?: string; e2e?: string }> }) {
  const sp = await searchParams;
  const q = new URLSearchParams();
  if (sp.as === "host") q.set("as", "host");
  const next = safeNext(sp.next);
  if (next !== "/") q.set("next", next);
  if (sp.e2e === "1") q.set("e2e", "1");
  redirect(q.size ? `/signin?${q}` : "/signin");
}
