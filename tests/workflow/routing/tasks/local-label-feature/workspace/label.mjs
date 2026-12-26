const labels = new Map([
  ["sent", "Sent"],
  ["delivered", "Delivered"],
]);
console.log(labels.get(process.argv[2]) ?? "Unknown");
