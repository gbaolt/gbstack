import { getUser } from "./users.mjs";

export function profileTitle(id) {
  const user = getUser(id);
  return user ? `Profile of ${user.name}` : "Unknown user";
}
