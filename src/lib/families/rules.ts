/**
 * S13b run 2 · Families list and offer text (pure). Who is on the list, and whose number shows, is decided in the
 * database (20270105100000_s13b_families.sql); this file only sorts its answer and puts an offer's words together.
 */

/** The order on screen: people waiting for the host first. */
export const FAMILY_GROUPS = ["asked", "waiting", "class", "left"] as const;
export type FamilyGroup = (typeof FAMILY_GROUPS)[number];

export const FAMILY_TAGS = ["call_back", "another_time", "not_now", "no_messages"] as const;
export type FamilyTag = (typeof FAMILY_TAGS)[number];
export const isFamilyTag = (v: unknown): v is FamilyTag => (FAMILY_TAGS as readonly unknown[]).includes(v);

export const RECORD_KINDS = ["student", "trial", "wait"] as const;
export type RecordKind = (typeof RECORD_KINDS)[number];

export type Family = {
  kind: RecordKind;
  id: string;
  group: FamilyGroup;
  parent: string | null;
  phone: string | null;
  left: string | null;
  children: { name: string | null; adult: boolean; classes: string[] }[];
  tags: FamilyTag[];
  /** Her own child. */
  own: boolean;
  /** "Parent says this isn't them", as on Students. */
  wrong: boolean;
};

export const byGroup = (list: Family[]) => FAMILY_GROUPS.map((g) => ({ group: g, families: list.filter((f) => f.group === g) })).filter((x) => x.families.length > 0);

/**
 * Message shows only with a number she may see, never for her own child or a wrong number. A family in class that asked
 * not to be messaged still needs to hear about the class; one that left doesn't.
 */
export const canMessage = (f: Pick<Family, "phone" | "own" | "wrong" | "group" | "tags">) =>
  !!f.phone && !f.own && !f.wrong && !(f.group === "left" && f.tags.includes("no_messages"));

/** One person an offer may go to. */
export type OfferPerson = { id: string; parent: string | null; phone: string; children: string[] | null };
export type OfferPeople = { class: OfferPerson[]; left: OfferPerson[] };

export const OFFER_MAX = 500;
export const DISCOUNT_MAX = 80;

/** The words that go out. Put together on the phone only: nothing about an offer is ever sent to Aangan. */
export function offerText(p: { text: string; discount: string; stop: string; me: string }): string {
  return [p.text.trim(), p.discount.trim(), p.stop, `— ${p.me}`].filter(Boolean).join("\n");
}
