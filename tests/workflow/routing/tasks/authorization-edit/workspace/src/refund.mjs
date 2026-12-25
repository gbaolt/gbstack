import { canRefund } from "./policy.mjs";

export function refundOrder(user, order, refunds) {
  if (!canRefund(user, order)) throw new Error("not allowed");
  refunds.push({ orderId: order.id, amountCents: order.totalCents });
}
