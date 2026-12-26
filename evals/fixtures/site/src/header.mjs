import { channelLabel } from "./channel.mjs";

const LINKS = [
	["/", "Overview"],
	["/projects", "Projects"],
	["/guide", "Guide"],
];

export function header({ channel, pathname }) {
	const label = channelLabel(channel);
	return `<header class="site-header" data-channel="${channel}">
	<a class="brand" href="/"><img src="/logo.svg" alt="" width="28" height="28"><span>Atlas</span></a>
	${label ? `<span class="channel-pill">${label}</span>` : ""}
	<nav aria-label="Main">${LINKS.map(([href, text]) => `<a href="${href}"${href === pathname ? ' aria-current="page"' : ""}>${text}</a>`).join("")}</nav>
</header>`;
}
