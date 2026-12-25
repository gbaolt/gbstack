export function listOrders(db) {
  return db.orders.map(({ id, totalCents }) => ({ id, totalCents }));
}
