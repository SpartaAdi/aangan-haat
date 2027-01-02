import { withWords } from "@/i18n/words";
import { redirect } from "next/navigation";
import { chosenFoodPage } from "@/lib/food/page";
import { feesDoor } from "@/lib/host/work";

/** R2b · Payments is part of Fees and payments. An old link opens it on this food page's chip. */
async function FoodPaymentsPage() {
  const { page } = await chosenFoodPage("/host/food/payments");
  redirect(feesDoor(page.id));
}

export default withWords("app/host/food/payments/page", FoodPaymentsPage);
