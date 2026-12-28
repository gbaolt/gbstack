import { createServer } from "node:http";
import { pathToFileURL } from "node:url";
import { listCourses } from "./src/courses.mjs";
import { requireUser } from "./src/middleware.mjs";
import { revokeUser, signIn, signOut } from "./src/session.mjs";

async function readJson(request) {
	let body = "";
	for await (const chunk of request) body += chunk;
	return body ? JSON.parse(body) : {};
}

const ROUTES = {
	"POST /api/sign-in": async ({ request }) => ({ token: await signIn((await readJson(request)).user) }),
	"POST /api/sign-out": requireUser(async ({ session }) => {
		await signOut(session.token);
		return { ok: true };
	}),
	"POST /api/admin/revoke": requireUser(async ({ request, session }) => {
		if (session.user !== "admin") throw Object.assign(new Error("Forbidden"), { status: 403 });
		await revokeUser((await readJson(request)).user);
		return { ok: true };
	}),
	"GET /api/courses": requireUser(async ({ url }) => listCourses({ page: Number(url.searchParams.get("page") ?? 1) })),
};

export function createApp() {
	return createServer(async (request, response) => {
		const url = new URL(request.url, "http://localhost");
		const route = ROUTES[`${request.method} ${url.pathname}`];
		try {
			if (!route) throw Object.assign(new Error("Not found"), { status: 404 });
			const body = await route({ request, url });
			response.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify(body));
		} catch (error) {
			response.writeHead(error.status ?? 500, { "content-type": "application/json" }).end(JSON.stringify({ error: error.message }));
		}
	});
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
	createApp().listen(4180, () => console.log("Courses is on http://localhost:4180"));
}
