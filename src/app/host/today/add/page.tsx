import { withWords } from "@/i18n/words";
import { redirect } from "next/navigation";

/** R2a: "Add Thursday every week instead" is part of the Extra class screen now. Old links land on the same list. */
function AddTodayPage(): never {
  redirect("/host/today/extra?every=1");
}

export default withWords("app/host/today/add/page", AddTodayPage);
