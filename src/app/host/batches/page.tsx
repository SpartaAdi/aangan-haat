import { redirect } from "next/navigation";

/** R2a: "Batches and students" became the Students tab. Old links and home-screen shortcuts land there. */
export default function BatchesPage(): never {
  redirect("/host/students");
}
