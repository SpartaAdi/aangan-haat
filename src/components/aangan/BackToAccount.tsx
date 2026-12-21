import { loadAccount } from "@/lib/auth/account";
import { BackLink } from "./BackLink";

/**
 * S-IA build: Profile's sub-screens (Settings, Download my data, Edit profile…) are also opened from host More. In host
 * view the back arrow returns there; everyone else goes back to Profile, as before.
 */
export async function BackToAccount({ label }: { label: string }) {
  const account = await loadAccount().catch(() => null);
  const host = !!account?.profile.roles.includes("host") && account.profile.last_mode === "host";
  return <BackLink href={host ? "/host/more" : "/profile"} label={label} />;
}
