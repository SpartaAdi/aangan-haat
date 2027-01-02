import { withWords } from "@/i18n/words";
import { redirect } from "next/navigation";
import { chosenCatalogPage } from "@/lib/catalog/page";
import { feesDoor } from "@/lib/host/work";

/** R2b · Payments is part of Fees and payments. An old link opens it on this page's chip. */
async function CatalogPaymentsPage() {
  const { page } = await chosenCatalogPage("/host/catalog/payments");
  redirect(feesDoor(page.id));
}

export default withWords("app/host/catalog/payments/page", CatalogPaymentsPage);
