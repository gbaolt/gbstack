export function canRefund(user, order) {
  return user.role === "support" && user.region === order.region;
}
