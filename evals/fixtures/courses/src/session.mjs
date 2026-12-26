import { randomUUID } from "node:crypto";
import { db } from "./db.mjs";

const CACHE_MS = 5 * 60 * 1000;
const cache = new Map();

export async function signIn(user) {
	const session = { token: randomUUID(), user };
	await db.sessions.insert(session);
	return session.token;
}

export async function getSession(token, { disableCache = false } = {}) {
	const hit = cache.get(token);
	if (!disableCache && hit && hit.expires > Date.now()) return hit.session;
	const session = await db.sessions.find(token);
	if (session) cache.set(token, { session, expires: Date.now() + CACHE_MS });
	return session;
}

export async function signOut(token) {
	cache.delete(token);
	await db.sessions.remove(token);
}

export async function revokeUser(user) {
	await db.sessions.removeByUser(user);
}
