import { Fragment } from "react";

/** The dot between two facts. It stays with the fact before it, so no line ever begins with a dot. */
export const DOT = "\u00a0· ";
/** "10–11:30 AM", "Sun, 27 Dec", "Mon 5–6 PM": never broken in the middle. */
const TIME = /^.{0,12}\d.{0,16}$/;

/** "Sun, 27 Dec · 10–11:30 AM · Weekend batch", breaking only between the facts. */
export function Dotted({ text }: { text: string }) {
  return text.split(" · ").map((part, i) => (
    <Fragment key={part}>
      {i > 0 && DOT}
      <span className={TIME.test(part) ? "whitespace-nowrap" : undefined}>{part}</span>
    </Fragment>
  ));
}
