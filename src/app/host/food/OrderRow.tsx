import { getTranslations } from "next-intl/server";
import type { FoodOrder } from "@/lib/food/load";
import { rupees } from "@/lib/food/rules";
import {
  deleteFoodOrder,
  setFoodOrderPaid,
  setFoodOrderStatus,
} from "./actions";
import { DeleteAsk, MarkButton, PaidButtons, RecordRow } from "./RecordRow";

/**
 * R2a · One order on a line, on Today and in Orders: "Collected" is one tap, a tap on the line opens Ready, how they paid
 * and Delete. The flat is only ever on her own screens.
 */
export async function OrderRow({
  order: o,
  showTime = true,
}: {
  order: FoodOrder;
  showTime?: boolean;
}) {
  const [t, to] = await Promise.all([
    getTranslations("food"),
    getTranslations("orders"),
  ]);
  const step = (s: "ready" | "collected") => (
    <form action={setFoodOrderStatus}>
      <input type="hidden" name="order" value={o.id} />
      <input
        type="hidden"
        name="status"
        value={o.status === s ? (s === "collected" ? "ready" : "open") : s}
      />
      <MarkButton
        on={o.status === s || (s === "ready" && o.status === "collected")}
        label={t(s)}
        testId={`order-${s}`}
      />
    </form>
  );
  return (
    <RecordRow
      testId="order-row"
      status={o.status}
      who={o.name}
      where={`${o.tower}${o.flat ? `-${o.flat}` : ""}`}
      what={o.lines.map((l) => `${l.qty}\u00a0×\u00a0${l.name}`).join(", ")}
      when={showTime ? o.pickup_note : null}
      total={rupees(o.total)}
      paid={{ yes: !!o.paid_method, label: to("notPaid"), button: t("paid") }}
      openLabel={to("open", { name: o.name })}
      mark={step("collected")}
      pay={
        <PaidButtons
          action={setFoodOrderPaid}
          id={o.id}
          name="order"
          method={o.paid_method}
          testId="order"
          words={{
            how: to("howPaid"),
            undo: t("undoPaid"),
            paid: o.paid_method
              ? t("paidVia", { method: t(`method.${o.paid_method}`) })
              : "",
            methods: {
              upi: t("method.upi"),
              cash: t("method.cash"),
              other: t("method.other"),
            },
          }}
        />
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4">
        {step("ready")}
        <DeleteAsk
          action={deleteFoodOrder}
          id={o.id}
          name="order"
          testId="order"
          words={{
            ask: t("deleteOrder"),
            sure: to("deleteSure"),
            yes: to("deleteYes"),
          }}
        />
      </div>
    </RecordRow>
  );
}
