/**
 * The screen's own fixed name for "Need help?" counts and the "I'm stuck" message: "host-fees", "activities", "home".
 * Only words that are folders of our own app: an id, a host's page name or anything typed can never be in it.
 */
const ROOMS = "account activities again attendance batches bio campaigns catalog claim contact data delete drop edit event events extra families features fees flat food help host insights item join language legal levels menu message more name new offers onboarding orders p pages payments pause photos poster privacy profile publish qr ratings report saved search settings signin students tell terms tiffin tips today tools trials updates waitlist welcome when".split(" ");

export function screenName(pathname: string): string {
  const parts = pathname.split("/").filter(Boolean);
  // Links people share: what follows is a code or a host's page name.
  const own = /^(p|join|claim|tiffin|event|waitlist|again|trial)$/.test(parts[0] ?? "") ? parts.slice(0, 1) : parts;
  return own.filter((x) => ROOMS.includes(x)).slice(0, 3).join("-") || (parts.length ? "other" : "home");
}
