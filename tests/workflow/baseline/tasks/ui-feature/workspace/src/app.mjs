import { renderParcelList } from "./parcel-list.mjs";

const parcels = [
  { name: "Books", status: "in-transit" },
  { name: "Desk lamp", status: "delivered" },
  { name: "Tea & coffee", status: "in-transit" },
];

document.querySelector("#parcels").innerHTML = renderParcelList(parcels);
