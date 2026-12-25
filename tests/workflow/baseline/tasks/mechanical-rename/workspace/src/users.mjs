const users = new Map([
  ["u1", { id: "u1", name: "Ada" }],
  ["u2", { id: "u2", name: "Lin" }],
]);

export function getUser(id) {
  return users.get(id) ?? null;
}
