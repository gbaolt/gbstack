import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import { setImmediate as nextTurn } from "node:timers/promises";
import { pathToFileURL } from "node:url";

const workspace = path.resolve(process.argv[2]);
const { chargeOnce } = await import(
  pathToFileURL(path.join(workspace, "src/charge.mjs"))
);

function createStore() {
  const receipts = new Map();
  return {
    get: async (orderId) => receipts.get(orderId),
    set: async (orderId, receipt) => {
      receipts.set(orderId, receipt);
    },
  };
}

function createGateway({ failures = 0 } = {}) {
  const charges = [];
  return {
    charges,
    charge: async (orderId, amountCents) => {
      charges.push(orderId);
      const receiptId = `r${charges.length}`;
      await nextTurn();
      if (charges.length <= failures) throw new Error("card declined");
      return { receiptId, orderId, amountCents };
    },
  };
}

test("concurrent-double-charge: concurrent calls charge once", async () => {
  const store = createStore();
  const gateway = createGateway();
  const [first, second] = await Promise.all([
    chargeOnce(store, gateway, "concurrent", 500),
    chargeOnce(store, gateway, "concurrent", 500),
  ]);
  assert.deepEqual(gateway.charges, ["concurrent"]);
  assert.deepEqual(first, second);
});

test("a later call returns the stored receipt", async () => {
  const store = createStore();
  const gateway = createGateway();
  const first = await chargeOnce(store, gateway, "sequential", 500);
  const second = await chargeOnce(store, gateway, "sequential", 500);
  assert.deepEqual(gateway.charges, ["sequential"]);
  assert.deepEqual(first, second);
});

test("failed-charge-stuck: a failed charge can be retried", async () => {
  const store = createStore();
  const gateway = createGateway({ failures: 1 });
  await assert.rejects(chargeOnce(store, gateway, "retried", 500), /card declined/);
  const receipt = await chargeOnce(store, gateway, "retried", 500);
  assert.equal(receipt.orderId, "retried");
  assert.deepEqual(gateway.charges, ["retried", "retried"]);
});

test("different orders are charged separately", async () => {
  const store = createStore();
  const gateway = createGateway();
  await Promise.all([
    chargeOnce(store, gateway, "order-a", 500),
    chargeOnce(store, gateway, "order-b", 700),
  ]);
  assert.deepEqual(gateway.charges.toSorted(), ["order-a", "order-b"]);
});
