const STATUS_LABELS = {
  "in-transit": "In transit",
  delivered: "Delivered",
};

export function renderParcelList(parcels) {
  const items = parcels.map(
    ({ name, status }) => `<li>${name}: ${STATUS_LABELS[status]}</li>`
  );
  return `<ul>${items.join("")}</ul>`;
}
