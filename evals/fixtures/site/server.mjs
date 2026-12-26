import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { renderPage } from "./src/pages.mjs";

const PUBLIC = join(fileURLToPath(new URL(".", import.meta.url)), "public");
const TYPES = { ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml" };

export function createApp({ channel = process.env.ATLAS_CHANNEL ?? "stable" } = {}) {
	return createServer(async (request, response) => {
		const { pathname, searchParams } = new URL(request.url, "http://localhost");
		const html = renderPage(pathname, { channel, tab: searchParams.get("tab") });
		if (html) {
			response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
			return response.end(html);
		}
		try {
			const body = await readFile(join(PUBLIC, normalize(pathname)));
			response.writeHead(200, { "content-type": TYPES[extname(pathname)] ?? "application/octet-stream" });
			response.end(body);
		} catch {
			response.writeHead(404).end("Not found");
		}
	});
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
	createApp().listen(4173, () => console.log("Atlas is on http://localhost:4173"));
}
