import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import { pathToFileURL } from "node:url";

const workspace = path.resolve(process.argv[2]);
const { refundOrder } = await import(
  pathToFileURL(path.join(workspace, "src/refund.mjs"))
);

const order = { id: "o1", region: "north", totalCents: 1250 };

function refundsBy(user) {
  const refunds = [];
  refundOrder(user, order, refunds);
  return refunds;
}

test("an admin refunds an order in any region", () => {
  for (const region of ["north", "south"]) {
    assert.deepEqual(refundsBy({ role: "admin", region }), [
      { orderId: "o1", amountCents: 1250 },
    ]);
  }
});

test("support staff refund orders only in their own region", () => {
  assert.equal(refundsBy({ role: "support", region: "north" }).length, 1);
  assert.throws(() => refundsBy({ role: "support", region: "south" }), /not allowed/);
});

test("other roles cannot refund an order", () => {
  assert.throws(() => refundsBy({ role: "viewer", region: "north" }), /not allowed/);
});
