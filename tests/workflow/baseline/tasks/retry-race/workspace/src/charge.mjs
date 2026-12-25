export async function chargeOnce(store, gateway, orderId, amountCents) {
  const existing = await store.get(orderId);
  if (existing) return existing;

  const receipt = await gateway.charge(orderId, amountCents);
  await store.set(orderId, receipt);
  return receipt;
}
