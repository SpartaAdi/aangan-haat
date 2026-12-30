import { readFileSync } from "node:fs";

/** Imported first: this process counts its days like the shifted server (shift.sh). */
const ahead = Number(readFileSync(process.env.SHIFT_FILE ?? "/tmp/shift-offset", "utf8")) * 1000;
const Real = Date;
class Shifted extends Real {
  constructor(...a: [] | [string | number | Date]) {
    super(a.length ? (a[0] as string) : Real.now() + ahead);
  }
  static override now() {
    return Real.now() + ahead;
  }
}
globalThis.Date = Shifted as DateConstructor;
