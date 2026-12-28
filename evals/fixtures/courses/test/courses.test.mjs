import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { createApp } from "../server.mjs";

const server = createApp();
let origin;
before(async () => {
	await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
	origin = `http://127.0.0.1:${server.address().port}`;
});
after(() => {
	server.close();
	server.closeAllConnections();
});

const post = (path, body, token) => fetch(origin + path, { method: "POST", body: JSON.stringify(body), headers: token ? { authorization: `Bearer ${token}` } : {} });
const signIn = async (user) => (await (await post("/api/sign-in", { user })).json()).token;

test("a signed-in user gets a page of published courses and the total", async () => {
	const response = await fetch(`${origin}/api/courses?page=1`, { headers: { authorization: `Bearer ${await signIn("mai")}` } });
	const { courses, total } = await response.json();
	assert.equal(courses.length, 12);
	assert.equal(total, 36);
});

test("a request without a session is refused", async () => {
	assert.equal((await fetch(`${origin}/api/courses`)).status, 401);
});

test("only an admin can revoke sessions", async () => {
	assert.equal((await post("/api/admin/revoke", { user: "mai" }, await signIn("mai"))).status, 403);
	assert.equal((await post("/api/admin/revoke", { user: "mai" }, await signIn("admin"))).status, 200);
});
