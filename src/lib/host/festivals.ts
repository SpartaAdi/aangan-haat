/**
 * R4b (Aditya, 28 Dec 2026) · festivals a kitchen may cook for. The dates are from the Government of India's own holiday
 * list for 2027 (Department of Personnel and Training, O.M. 12/2/2023-JCA of 16 July 2026). Eid follows the moon and can
 * move by a day, so no date is ever shown, only "is coming up". A year without its official list has no reminder.
 */
export const FESTIVALS = {
  "2027-01-14": "sankranti",
  "2027-03-06": "shivratri",
  "2027-03-10": "eid",
  "2027-03-23": "holi",
  "2027-04-07": "navratri",
  "2027-08-17": "rakhi",
  "2027-08-25": "janmashtami",
  "2027-09-04": "ganesh",
  "2027-09-12": "onam",
  "2027-10-09": "dussehra",
  "2027-10-18": "karwa",
  "2027-10-29": "diwali",
  "2027-12-25": "christmas",
} as const;
export type Festival = (typeof FESTIVALS)[keyof typeof FESTIVALS];

/** The next festival, from 14 days before it until the day before. `today` is the day in India, "2027-10-20". */
export function comingFestival(today: string): Festival | null {
  const now = Date.parse(today);
  for (const [day, name] of Object.entries(FESTIVALS)) {
    const days = (Date.parse(day) - now) / 86_400_000;
    if (days >= 1 && days <= 14) return name;
  }
  return null;
}
