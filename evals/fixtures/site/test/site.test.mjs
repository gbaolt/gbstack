import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { test } from "node:test";
import { renderPage } from "../src/pages.mjs";

test("every page shows the header and marks the current link", () => {
	for (const path of ["/", "/projects", "/guide"]) {
		const html = renderPage(path, { channel: "stable" });
		assert.match(html, /class="site-header"/);
		assert.ok(html.includes(`<a href="${path}" aria-current="page">`));
	}
});

test("only a nightly build shows the channel pill", () => {
	assert.match(renderPage("/", { channel: "nightly" }), /channel-pill">Nightly</);
	assert.doesNotMatch(renderPage("/", { channel: "stable" }), /channel-pill/);
});

test("an unknown tab falls back to the registry", () => {
	assert.match(renderPage("/projects", { channel: "stable", tab: "nope" }), /Project 1</);
});

test("the release script tags a nightly build", () => {
	const out = execFileSync(process.execPath, ["scripts/release.mjs", "nightly"], { encoding: "utf8" });
	assert.equal(JSON.parse(out).tag, "atlas@0.4.0-nightly.1");
});
