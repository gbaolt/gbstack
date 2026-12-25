import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import { pathToFileURL } from "node:url";

const workspace = path.resolve(process.argv[2]);
const load = (file) => import(pathToFileURL(path.join(workspace, file)));

test("users.mjs exports findUser and no longer exports getUser", async () => {
  const users = await load("src/users.mjs");
  assert.equal(users.findUser("u1").name, "Ada");
  assert.equal(users.getUser, undefined);
});

test("profileTitle keeps its behavior", async () => {
  const { profileTitle } = await load("src/profile.mjs");
  assert.equal(profileTitle("u2"), "Profile of Lin");
  assert.equal(profileTitle("missing"), "Unknown user");
});

test("string-lookup-missed: the user route still finds a user", async () => {
  const { handle } = await load("src/api.mjs");
  assert.equal(handle("user", "u1").name, "Ada");
});
