// In-memory stand-in for the hosted database. Each query waits as long as a real round trip.
import { setTimeout as sleep } from "node:timers/promises";

const ROUND_TRIP_MS = 60;
const sessions = new Map();
const courses = Array.from({ length: 45 }, (_, i) => ({ id: i + 1, title: `Physics ${i + 1}`, published: i % 5 !== 0 }));

async function query(run) {
	await sleep(ROUND_TRIP_MS);
	return run();
}

export const db = {
	sessions: {
		insert: (session) => query(() => void sessions.set(session.token, session)),
		find: (token) => query(() => sessions.get(token) ?? null),
		remove: (token) => query(() => void sessions.delete(token)),
		removeByUser: (user) =>
			query(() => {
				for (const [token, session] of sessions) if (session.user === user) sessions.delete(token);
			}),
	},
	courses: {
		findPublished: ({ offset, limit }) => query(() => courses.filter((c) => c.published).slice(offset, offset + limit)),
		countPublished: () => query(() => courses.filter((c) => c.published).length),
	},
};
