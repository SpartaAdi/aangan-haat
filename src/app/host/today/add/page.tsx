import { redirect } from "next/navigation";

/** R2a: "Add Thursday every week instead" is part of the Extra class screen now. Old links land on the same list. */
export default function AddTodayPage(): never {
  redirect("/host/today/extra?every=1");
}
