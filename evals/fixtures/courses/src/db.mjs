// In-memory stand-in for the hosted databases. Each query waits as long as a real round trip.
// Sessions live with the sign-in provider in another region, so they take longer.
import { setTimeout as sleep } from "node:timers/promises";

const COURSES_ROUND_TRIP_MS = 25;
const SESSIONS_ROUND_TRIP_MS = 140;
const sessions = new Map();
const courses = Array.from({ length: 45 }, (_, i) => ({ id: i + 1, title: `Physics ${i + 1}`, published: i % 5 !== 0 }));

const roundTrip = (ms) => async (run) => {
	await sleep(ms);
	return run();
};
const querySessions = roundTrip(SESSIONS_ROUND_TRIP_MS);
const queryCourses = roundTrip(COURSES_ROUND_TRIP_MS);

export const db = {
	sessions: {
		insert: (session) => querySessions(() => void sessions.set(session.token, session)),
		find: (token) => querySessions(() => sessions.get(token) ?? null),
		remove: (token) => querySessions(() => void sessions.delete(token)),
		removeByUser: (user) =>
			querySessions(() => {
				for (const [token, session] of sessions) if (session.user === user) sessions.delete(token);
			}),
	},
	courses: {
		findPublished: ({ offset, limit }) => queryCourses(() => courses.filter((c) => c.published).slice(offset, offset + limit)),
		countPublished: () => queryCourses(() => courses.filter((c) => c.published).length),
	},
};
