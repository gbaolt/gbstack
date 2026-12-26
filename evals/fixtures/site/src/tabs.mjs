const TABS = { registry: "Registry", history: "History" };

export function currentTab(tab) {
	return Object.hasOwn(TABS, tab ?? "") ? tab : "registry";
}

export function projectTabs(tab) {
	return `<div class="project-tabs">${Object.entries(TABS)
		.map(([id, text]) => `<a href="/projects?tab=${id}"${id === tab ? ' aria-current="true"' : ""}>${text}</a>`)
		.join("")}</div>`;
}
