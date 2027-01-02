import { withWords } from "@/i18n/words";
import { redirect } from "next/navigation";

/** R2a: "Batches and students" became the Students tab. Old links and home-screen shortcuts land there. */
function BatchesPage(): never {
  redirect("/host/students");
}

export default withWords("app/host/batches/page", BatchesPage);
