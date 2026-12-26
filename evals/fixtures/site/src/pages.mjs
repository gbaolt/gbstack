import { header } from "./header.mjs";
import { currentTab, projectTabs } from "./tabs.mjs";

const rows = (name) =>
	Array.from({ length: 40 }, (_, i) => `<li class="row"><strong>${name} ${i + 1}</strong><span>${(i * 37) % 400} t</span></li>`).join("");

const SECTIONS = ["Register", "Report", "Verify", "Issue", "Retire"];

const PAGES = {
	"/": () => ["Overview", `<h1>Overview</h1><ul class="rows">${rows("Update")}</ul>`],
	"/projects": ({ tab }) => {
		const id = currentTab(tab);
		return ["Projects", `${projectTabs(id)}<h1>Projects</h1><ul class="rows">${rows(id === "registry" ? "Project" : "Event")}</ul>`];
	},
	"/guide": () => [
		"Guide",
		`<h1>Guide</h1><ul class="toc">${SECTIONS.map((s) => `<li><a href="#${s.toLowerCase()}">${s}</a></li>`).join("")}</ul>${SECTIONS.map(
			(s) => `<section class="guide-section"><h2 id="${s.toLowerCase()}">${s}</h2>${"<p>Each project moves through this step once. The registry records who did it and when.</p>".repeat(12)}</section>`,
		).join("")}`,
	],
};

export function renderPage(pathname, { channel, tab }) {
	if (!Object.hasOwn(PAGES, pathname)) return null;
	const [title, body] = PAGES[pathname]({ tab });
	return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} · Atlas</title>
${["base", "header", "tabs", "rows", "guide"].map((s) => `<link rel="stylesheet" href="/styles/${s}.css">`).join("\n")}
<script type="module" src="/router.js"></script>
</head>
<body>
${header({ channel, pathname })}
<main id="page">${body}</main>
</body>
</html>`;
}
