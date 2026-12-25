import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { pathToFileURL } from "node:url";

const workspace = path.resolve(process.argv[2]);
const load = (file) => import(pathToFileURL(path.join(workspace, file)));
const { listOrders } = await load("server/orders.mjs");
const { renderOrderRow } = await load("client/order-row.mjs");

const db = {
  orders: [
    { id: "o1", totalCents: 1250, internalNote: "fragile" },
    { id: "o2", totalCents: 900, internalNote: "" },
  ],
  estimates: new Map([["o1", "2026-01-05"]]),
};

test("the server returns the contract fields", () => {
  assert.deepEqual(listOrders(db), [
    { id: "o1", totalCents: 1250, deliveryEstimate: "2026-01-05" },
    { id: "o2", totalCents: 900, deliveryEstimate: null },
  ]);
});

test("field-name-mismatch: the client shows the estimate from the server", () => {
  const row = renderOrderRow(listOrders(db)[0]);
  assert.match(row, /Order o1: \$12\.50/);
  assert.match(row, /Arrives 2026-01-05/);
});

test("missing-estimate-rendered: the client handles an order without an estimate", () => {
  const row = renderOrderRow(listOrders(db)[1]);
  assert.match(row, /No estimate yet/);
  assert.doesNotMatch(row, /null|undefined/);
});

test("the contract records revision 2", () => {
  const contract = JSON.parse(
    fs.readFileSync(path.join(workspace, "contract.json"), "utf8")
  );
  assert.equal(contract.contractRevision, 2);
  assert.deepEqual(contract.orderFields, ["id", "totalCents", "deliveryEstimate"]);
});
