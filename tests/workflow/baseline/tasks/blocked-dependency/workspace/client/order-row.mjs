export function renderOrderRow(order) {
  return `Order ${order.id}: $${(order.totalCents / 100).toFixed(2)}`;
}
