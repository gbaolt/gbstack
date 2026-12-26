import { readFileSync } from "node:fs";
import { CHANNELS } from "../src/channel.mjs";

const { version } = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
const channel = process.argv[2] ?? "stable";
if (!CHANNELS.includes(channel)) {
	console.error(`Unknown channel "${channel}". Use one of: ${CHANNELS.join(", ")}.`);
	process.exit(1);
}
const full = channel === "nightly" ? `${version}-nightly.1` : version;
console.log(JSON.stringify({ channel, version: full, tag: `atlas@${full}` }));
