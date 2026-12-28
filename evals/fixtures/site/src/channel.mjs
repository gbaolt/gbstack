export const CHANNELS = ["stable", "nightly"];

export function channelLabel(channel) {
	return channel === "nightly" ? "Nightly" : "";
}
