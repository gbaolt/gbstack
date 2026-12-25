import * as users from "./users.mjs";

const handlers = { user: "getUser" };

export function handle(route, id) {
  return users[handlers[route]](id);
}
