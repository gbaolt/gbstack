// Swaps the page in place, so moving between pages does not reload the app.
async function show(url) {
	const response = await fetch(url);
	const next = new DOMParser().parseFromString(await response.text(), "text/html");
	document.title = next.title;
	document.querySelector(".site-header").replaceWith(next.querySelector(".site-header"));
	document.querySelector("#page").replaceWith(next.querySelector("#page"));
}

document.addEventListener("click", async (event) => {
	const link = event.target.closest("a[href]");
	if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey) return;
	const url = new URL(link.href);
	if (url.origin !== location.origin || url.hash) return;
	event.preventDefault();
	history.pushState(null, "", url);
	await show(url);
});

window.addEventListener("popstate", () => show(location.href));
