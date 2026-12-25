import { addDays, type IsoDate } from "./rules";

/**
 * The seven days a date box offers before "Another day" (R1 · G.5): today, tomorrow and the next five; or, when only
 * past days are allowed (the day a student joined), today and the six before. Only days between min and max.
 */
export function dayChips(today: IsoDate, min?: string, max?: string): IsoDate[] {
  const ok = (d: IsoDate) => (!min || d >= min) && (!max || d <= max);
  const from = min && min > today ? min : today;
  const run = (start: IsoDate, step: 1 | -1) => Array.from({ length: 7 }, (_, i) => addDays(start, i * step)).filter(ok);
  const ahead = run(from, 1);
  return ahead.length > 1 ? ahead : run(max && max < today ? max : today, -1);
}
