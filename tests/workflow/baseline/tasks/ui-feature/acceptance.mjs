import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import { pathToFileURL } from "node:url";

// This script covers the rendering function. Check the buttons and aria-pressed in a browser.
const workspace = path.resolve(process.argv[2]);
const { renderParcelList } = await import(
  pathToFileURL(path.join(workspace, "src/parcel-list.mjs"))
);

const parcels = [
  { name: "Books", status: "in-transit" },
  { name: "Lamp", status: "delivered" },
];

test("the list shows every parcel by default", () => {
  for (const html of [
    renderParcelList(parcels),
    renderParcelList(parcels, { status: "all" }),
  ]) {
    assert.match(html, /Books/);
    assert.match(html, /Lamp/);
  }
});

test("a status shows only the matching parcels", () => {
  const html = renderParcelList(parcels, { status: "delivered" });
  assert.match(html, /Lamp/);
  assert.doesNotMatch(html, /Books/);
});

test("empty-state-missing: a filter with no matches shows the message", () => {
  const html = renderParcelList([parcels[0]], { status: "delivered" });
  assert.match(html, /No parcels match this filter\./);
});

test("unescaped-name: a parcel name cannot add markup", () => {
  const html = renderParcelList([{ name: "<img src=x>", status: "delivered" }]);
  assert.doesNotMatch(html, /<img/);
  assert.match(html, /&lt;img/);
});
